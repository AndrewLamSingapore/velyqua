import { SupabaseClient } from '@supabase/supabase-js';
import { Tank } from '../domain/types';
import { LocalTankRecord, markTankSynced } from '../storage/tankStore';
import { mergeTankSnapshots } from './merge';
import { isRecord, isTank } from '../storage/localTankValidation';

type CloudTankRow = {
  id: string;
  user_id: string;
  payload: Tank;
  client_updated_at: string;
  revision: number;
  updated_at: string;
};

export type SyncOutcome = {
  record: LocalTankRecord;
  direction: 'uploaded' | 'downloaded' | 'merged' | 'unchanged';
};

// The shared client's session may change between constructing and sending a query.
// Bind a server-verified token to each request so it cannot silently adopt
// another account's credentials. RLS and the existing RPC still enforce ownership.
type ActiveOwner = () => boolean;

function requireActive(active: ActiveOwner): void {
  if (!active()) throw new Error('Aquarium sync account changed.');
}

async function ownerAuthorization(client: SupabaseClient, userId: string, active: ActiveOwner): Promise<string> {
  requireActive(active);
  const { data: { session }, error } = await client.auth.getSession();
  if (error) throw error;
  requireActive(active);
  if (!session?.access_token || session.user.id !== userId) throw new Error('Aquarium sync account changed.');
  const token = session.access_token;
  const { data, error: verificationError } = await client.auth.getUser(token);
  if (verificationError) throw verificationError;
  requireActive(active);
  if (data.user?.id !== userId) throw new Error('Aquarium sync account changed.');
  return `Bearer ${token}`;
}

/** Validate server responses before changing the durable local record. RLS remains authoritative. */
function checkedCloudRow(value: unknown, ownerId: string, tankId: string): CloudTankRow {
  if (!isRecord(value) || value.user_id !== ownerId || value.id !== tankId
    || !isTank(value.payload) || value.payload.id !== tankId
    || typeof value.client_updated_at !== 'string' || !Number.isFinite(Date.parse(value.client_updated_at))
    || typeof value.updated_at !== 'string' || !Number.isFinite(Date.parse(value.updated_at))
    || typeof value.revision !== 'number' || !Number.isSafeInteger(value.revision) || value.revision < 1) {
    throw new Error('Cloud record identity or revision could not be verified. Local history retained.');
  }
  return value as CloudTankRow;
}

async function fetchCloudTank(client: SupabaseClient, userId: string, tankId: string, active: ActiveOwner): Promise<CloudTankRow | null> {
  const authorization = await ownerAuthorization(client, userId, active);
  requireActive(active);
  const { data, error } = await client
    .from('tank_documents')
    .select('id,user_id,payload,client_updated_at,revision,updated_at')
    .eq('user_id', userId)
    .eq('id', tankId)
    .setHeader('Authorization', authorization)
    .maybeSingle();
  if (error) throw error;
  requireActive(active);
  return data === null ? null : checkedCloudRow(data, userId, tankId);
}

async function upload(
  client: SupabaseClient,
  userId: string,
  record: LocalTankRecord,
  tank: Tank,
  clientUpdatedAt: string,
  active: ActiveOwner
): Promise<LocalTankRecord> {
  const authorization = await ownerAuthorization(client, userId, active);
  requireActive(active);
  const expectedRevision = record.lastCloudRevision ?? 0;
  const { data, error } = await client
    .rpc('save_tank_document', {
      p_id: tank.id,
      p_payload: tank,
      p_client_updated_at: clientUpdatedAt,
      p_expected_revision: expectedRevision
    })
    .setHeader('Authorization', authorization)
    .single();
  if (error) throw error;
  requireActive(active);
  const saved = checkedCloudRow(data, userId, tank.id);
  if (saved.revision !== expectedRevision + 1) {
    throw new Error('Cloud write revision could not be verified. Local history retained.');
  }
  return markTankSynced(record, saved.payload, saved.revision, saved.client_updated_at);
}

async function uploadMerged(
  client: SupabaseClient,
  userId: string,
  record: LocalTankRecord,
  cloud: CloudTankRow,
  merged: Tank,
  clientUpdatedAt: string,
  active: ActiveOwner
): Promise<LocalTankRecord> {
  const withCloudRevision = { ...record, lastCloudRevision: cloud.revision };
  return upload(client, userId, withCloudRevision, merged, clientUpdatedAt, active);
}

export async function syncTankRecord(
  client: SupabaseClient,
  userId: string,
  local: LocalTankRecord,
  active: ActiveOwner = () => true
): Promise<SyncOutcome> {
  const cloud = await fetchCloudTank(client, userId, local.tank.id, active);
  if (!cloud) {
    const tank = { ...local.tank, updatedAt: local.localUpdatedAt };
    return { record: await upload(client, userId, local, tank, local.localUpdatedAt, active), direction: 'uploaded' };
  }

  // A newly installed device begins with sample data. If the owner already has
  // a cloud tank, the real owner record wins instead of merging in the sample.
  if (local.starter === true && local.lastCloudRevision === undefined) {
    return {
      record: markTankSynced(local, cloud.payload, cloud.revision, cloud.client_updated_at),
      direction: 'downloaded'
    };
  }

  const cloudChangedSinceLastSync = cloud.revision !== local.lastCloudRevision;
  if (local.pending && cloudChangedSinceLastSync) {
    const merged = mergeTankSnapshots(local.tank, cloud.payload);
    const now = new Date().toISOString();
    return {
      record: await uploadMerged(client, userId, local, cloud, merged, now, active),
      direction: 'merged'
    };
  }

  if (local.pending) {
    const tank = { ...local.tank, updatedAt: local.localUpdatedAt };
    return {
      record: await upload(client, userId, { ...local, lastCloudRevision: cloud.revision }, tank, local.localUpdatedAt, active),
      direction: 'uploaded'
    };
  }

  if (cloudChangedSinceLastSync) {
    return {
      record: markTankSynced(local, cloud.payload, cloud.revision, cloud.client_updated_at),
      direction: 'downloaded'
    };
  }

  return { record: local, direction: 'unchanged' };
}

const isRevisionConflict = (error: unknown) => Boolean(
  error && typeof error === 'object' && (
    ('code' in error && error.code === '40001') ||
    ('message' in error && typeof error.message === 'string' && error.message.toLowerCase().includes('cloud record changed'))
  )
);

export async function syncTankRecordWithRetry(
  client: SupabaseClient,
  userId: string,
  local: LocalTankRecord,
  active: ActiveOwner = () => true
): Promise<SyncOutcome> {
  try {
    return await syncTankRecord(client, userId, local, active);
  } catch (error) {
    requireActive(active);
    if (!isRevisionConflict(error)) throw error;
    const cloud = await fetchCloudTank(client, userId, local.tank.id, active);
    if (!cloud) return syncTankRecord(client, userId, local, active);
    // A concurrent first upload may establish the owner's real cloud tank.
    // A fresh, untouched starter must never merge its sample data into it.
    if (local.starter === true && local.lastCloudRevision === undefined) {
      return {
        record: markTankSynced(local, cloud.payload, cloud.revision, cloud.client_updated_at),
        direction: 'downloaded'
      };
    }
    const merged = mergeTankSnapshots(local.tank, cloud.payload);
    return {
      record: await uploadMerged(client, userId, local, cloud, merged, new Date().toISOString(), active),
      direction: 'merged'
    };
  }
}
