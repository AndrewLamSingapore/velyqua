import { SupabaseClient } from '@supabase/supabase-js';
import { Tank } from '../domain/types';
import { LocalTankRecord, markTankSynced } from '../storage/tankStore';
import { mergeTankSnapshots } from './merge';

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
async function ownerAuthorization(client: SupabaseClient, userId: string): Promise<string> {
  const { data: { session }, error } = await client.auth.getSession();
  if (error) throw error;
  if (!session?.access_token || session.user.id !== userId) throw new Error('Aquarium sync account changed.');
  const token = session.access_token;
  const { data, error: verificationError } = await client.auth.getUser(token);
  if (verificationError) throw verificationError;
  if (data.user?.id !== userId) throw new Error('Aquarium sync account changed.');
  return `Bearer ${token}`;
}

function verifyCloudOwner(row: CloudTankRow, userId: string, tankId: string): void {
  if (row.user_id !== userId || row.id !== tankId || row.payload?.id !== tankId) {
    throw new Error('Aquarium sync received a mismatched cloud record.');
  }
}

async function fetchCloudTank(client: SupabaseClient, userId: string, tankId: string): Promise<CloudTankRow | null> {
  const authorization = await ownerAuthorization(client, userId);
  const { data, error } = await client
    .from('tank_documents')
    .select('id,user_id,payload,client_updated_at,revision,updated_at')
    .eq('user_id', userId)
    .eq('id', tankId)
    .setHeader('Authorization', authorization)
    .maybeSingle();
  if (error) throw error;
  const row = data as CloudTankRow | null;
  if (row) verifyCloudOwner(row, userId, tankId);
  return row;
}

async function upload(
  client: SupabaseClient,
  userId: string,
  record: LocalTankRecord,
  tank: Tank,
  clientUpdatedAt: string
): Promise<LocalTankRecord> {
  const authorization = await ownerAuthorization(client, userId);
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
  const saved = data as CloudTankRow;
  if (!saved) throw new Error('Aquarium sync received no cloud receipt.');
  verifyCloudOwner(saved, userId, tank.id);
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
