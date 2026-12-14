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

async function fetchCloudTank(client: SupabaseClient, userId: string, tankId: string): Promise<CloudTankRow | null> {
  const { data, error } = await client
    .from('tank_documents')
    .select('id,user_id,payload,client_updated_at,revision,updated_at')
    .eq('user_id', userId)
    .eq('id', tankId)
    .maybeSingle();
  if (error) throw error;
  return data === null ? null : checkedCloudRow(data, userId, tankId);
}

async function upload(
  client: SupabaseClient,
  userId: string,
  record: LocalTankRecord,
  tank: Tank,
  clientUpdatedAt: string
): Promise<LocalTankRecord> {
  const expectedRevision = record.lastCloudRevision ?? 0;
  const { data, error } = await client
    .rpc('save_tank_document', {
      p_id: tank.id,
      p_payload: tank,
      p_client_updated_at: clientUpdatedAt,
      p_expected_revision: expectedRevision
    })
    .single();
  if (error) throw error;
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
  clientUpdatedAt: string
): Promise<LocalTankRecord> {
  const withCloudRevision = { ...record, lastCloudRevision: cloud.revision };
  return upload(client, userId, withCloudRevision, merged, clientUpdatedAt);
}

export async function syncTankRecord(
  client: SupabaseClient,
  userId: string,
  local: LocalTankRecord
): Promise<SyncOutcome> {
  const cloud = await fetchCloudTank(client, userId, local.tank.id);
  if (!cloud) {
    const tank = { ...local.tank, updatedAt: local.localUpdatedAt };
    return { record: await upload(client, userId, local, tank, local.localUpdatedAt), direction: 'uploaded' };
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
      record: await uploadMerged(client, userId, local, cloud, merged, now),
      direction: 'merged'
    };
  }

  if (local.pending) {
    const tank = { ...local.tank, updatedAt: local.localUpdatedAt };
    return {
      record: await upload(client, userId, { ...local, lastCloudRevision: cloud.revision }, tank, local.localUpdatedAt),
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
  local: LocalTankRecord
): Promise<SyncOutcome> {
  try {
    return await syncTankRecord(client, userId, local);
  } catch (error) {
    if (!isRevisionConflict(error)) throw error;
    const cloud = await fetchCloudTank(client, userId, local.tank.id);
    if (!cloud) return syncTankRecord(client, userId, local);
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
      record: await uploadMerged(client, userId, local, cloud, merged, new Date().toISOString()),
      direction: 'merged'
    };
  }
}
