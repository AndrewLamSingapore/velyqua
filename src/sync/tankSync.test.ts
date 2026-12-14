import { describe, expect, it, vi } from 'vitest';
import { SupabaseClient } from '@supabase/supabase-js';
import { LocalTankRecord } from '../storage/tankStore';
import { syncTankRecord } from './tankSync';

const local = (): LocalTankRecord => ({
  schemaVersion: 2,
  tank: {
    id: 'tank-1',
    name: 'River',
    volumeLitres: 90,
    profile: 'community',
    readings: [],
    activities: [],
    updatedAt: '2026-08-13T10:00:00.000Z'
  },
  localUpdatedAt: '2026-08-13T10:00:00.000Z',
  pending: true
});

function cloudRow() {
  return {
    id: 'tank-1', user_id: 'owner-1', payload: local().tank,
    client_updated_at: '2026-08-13T10:00:00.000Z', revision: 1,
    updated_at: '2026-08-13T10:00:00.000Z'
  };
}

function clientWithCloud(row: unknown, receipt: unknown = cloudRow()) {
  const maybeSingle = vi.fn().mockResolvedValue({ data: row, error: null });
  const eq2 = vi.fn().mockReturnValue({ maybeSingle });
  const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
  const select = vi.fn().mockReturnValue({ eq: eq1 });
  const from = vi.fn().mockReturnValue({ select });
  const single = vi.fn().mockResolvedValue({
    data: receipt,
    error: null
  });
  const rpc = vi.fn().mockReturnValue({ single });
  return { client: { from, rpc } as unknown as SupabaseClient, rpc };
}

describe('syncTankRecord', () => {
  it('creates the first cloud revision through the guarded RPC', async () => {
    const { client, rpc } = clientWithCloud(null);
    const outcome = await syncTankRecord(client, 'owner-1', local());
    expect(outcome.direction).toBe('uploaded');
    expect(rpc).toHaveBeenCalledWith('save_tank_document', expect.objectContaining({ p_expected_revision: 0 }));
    expect(outcome.record.pending).toBe(false);
  });

  it('downloads a newer cloud revision when local data is clean', async () => {
    const record = { ...local(), pending: false, lastCloudRevision: 1, lastSyncedAt: '2026-08-13T09:00:00.000Z' };
    const cloudTank = { ...record.tank, name: 'Cloud River', updatedAt: '2026-08-13T11:00:00.000Z' };
    const { client } = clientWithCloud({
      id: 'tank-1', user_id: 'owner-1', payload: cloudTank,
      client_updated_at: '2026-08-13T11:00:00.000Z', revision: 2, updated_at: '2026-08-13T11:00:00.000Z'
    });
    const outcome = await syncTankRecord(client, 'owner-1', record);
    expect(outcome.direction).toBe('downloaded');
    expect(outcome.record.tank.name).toBe('Cloud River');
  });

  it('downloads the owner cloud tank on a fresh second device without merging sample data', async () => {
    const starter = { ...local(), starter: true };
    const cloudTank = { ...starter.tank, name: 'Owner Tank', readings: [], updatedAt: '2026-08-12T11:00:00.000Z' };
    const { client, rpc } = clientWithCloud({
      id: 'tank-1', user_id: 'owner-1', payload: cloudTank,
      client_updated_at: '2026-08-12T11:00:00.000Z', revision: 7, updated_at: '2026-08-12T11:00:00.000Z'
    });
    const outcome = await syncTankRecord(client, 'owner-1', starter);
    expect(outcome.direction).toBe('downloaded');
    expect(outcome.record.tank.name).toBe('Owner Tank');
    expect(outcome.record.lastCloudRevision).toBe(7);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('pulls and merges after a guarded write detects a race', async () => {
    const firstCloud = {
      id: 'tank-1', user_id: 'owner-1', payload: local().tank,
      client_updated_at: '2026-08-13T09:00:00.000Z', revision: 1, updated_at: '2026-08-13T09:00:00.000Z'
    };
    const competingTank = {
      ...local().tank,
      activities: [{ id: 'other-device', type: 'observation' as const, occurredAt: '2026-08-13T10:30:00.000Z' }],
      updatedAt: '2026-08-13T10:30:00.000Z'
    };
    let read = 0;
    const maybeSingle = vi.fn().mockImplementation(() => Promise.resolve({
      data: read++ === 0 ? firstCloud : { ...firstCloud, payload: competingTank, revision: 2 },
      error: null
    }));
    const eq2 = vi.fn().mockReturnValue({ maybeSingle });
    const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
    const select = vi.fn().mockReturnValue({ eq: eq1 });
    const from = vi.fn().mockReturnValue({ select });
    const single = vi.fn()
      .mockResolvedValueOnce({ data: null, error: { code: '40001', message: 'Cloud record changed' } })
      .mockImplementationOnce(() => Promise.resolve({
        data: { ...cloudRow(), payload: competingTank, client_updated_at: '2026-08-13T10:31:00.000Z', revision: 3 },
        error: null
      }));
    const rpc = vi.fn().mockReturnValue({ single });
    const record = { ...local(), lastCloudRevision: 1 };
    const outcome = await (await import('./tankSync')).syncTankRecordWithRetry(
      { from, rpc } as unknown as SupabaseClient,
      'owner-1',
      record
    );
    expect(outcome.direction).toBe('merged');
    expect(outcome.record.tank.activities[0]?.id).toBe('other-device');
  });
});

it('does not upload or mark a divergent equal-time record as synced', async () => {
  const record = local();
  const stamp = record.localUpdatedAt;
  const reading: typeof record.tank.readings[number] = { id: 'same', parameter: 'nitrite', value: 0, unit: 'mg/L', observedAt: stamp, method: 'manual' };
  record.tank.readings = [reading];
  const cloudTank = { ...record.tank, readings: [{ ...reading, value: 0.37 }] };
  const { client, rpc } = clientWithCloud({
    id: 'tank-1', user_id: 'owner-1', payload: cloudTank,
    client_updated_at: stamp, revision: 2, updated_at: stamp
  });
  await expect(syncTankRecord(client, 'owner-1', record)).rejects.toMatchObject({ name: 'TankMergeConflict' });
  expect(rpc).not.toHaveBeenCalled();
  expect(record.pending).toBe(true);
});

it('downloads the winning cloud record after concurrent first-device creation without merging starter data', async () => {
  const starter = { ...local(), starter: true };
  starter.tank.activities = [{ id: 'starter-only', type: 'observation', occurredAt: starter.localUpdatedAt }];
  const cloudTank = { ...starter.tank, name: 'Real owner aquarium',
    activities: [{ id: 'owner-only', type: 'observation' as const, occurredAt: starter.localUpdatedAt }] };
  const maybeSingle = vi.fn()
    .mockResolvedValueOnce({ data: null, error: null })
    .mockResolvedValueOnce({ data: {
      id: starter.tank.id, user_id: 'owner-1', payload: cloudTank,
      client_updated_at: starter.localUpdatedAt, revision: 1, updated_at: starter.localUpdatedAt
    }, error: null });
  const eq2 = vi.fn().mockReturnValue({ maybeSingle });
  const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
  const select = vi.fn().mockReturnValue({ eq: eq1 });
  const from = vi.fn().mockReturnValue({ select });
  const single = vi.fn().mockResolvedValue({ data: null, error: { code: '40001', message: 'Cloud record changed' } });
  const rpc = vi.fn().mockReturnValue({ single });
  const outcome = await (await import('./tankSync')).syncTankRecordWithRetry(
    { from, rpc } as unknown as SupabaseClient, 'owner-1', starter
  );
  expect(outcome.direction).toBe('downloaded');
  expect(outcome.record.tank).toEqual(cloudTank);
  expect(outcome.record.pending).toBe(false);
  expect(outcome.record.starter).toBe(false);
  expect(rpc).toHaveBeenCalledTimes(1);
});


describe('cloud response scope and revision', () => {
  it('rejects cross-owner, wrong tank, malformed payload and invalid revision before any write', async () => {
    const valid = cloudRow();
    for (const row of [
      { ...valid, user_id: 'owner-2' },
      { ...valid, id: 'different-tank' },
      { ...valid, payload: { ...valid.payload, id: 'different-tank' } },
      { ...valid, payload: null },
      { ...valid, revision: 0 },
      { ...valid, revision: 1.5 },
      { ...valid, client_updated_at: 'invalid' }
    ]) {
      const { client, rpc } = clientWithCloud(row);
      const record = local();
      await expect(syncTankRecord(client, 'owner-1', record)).rejects.toThrow('Local history retained');
      expect(rpc).not.toHaveBeenCalled();
      expect(record.pending).toBe(true);
      expect(record.tank.name).toBe('River');
    }
  });

  it('does not mark a mismatched write receipt as synchronized', async () => {
    const valid = cloudRow();
    for (const receipt of [null, { ...valid, user_id: 'owner-2' },
      { ...valid, payload: { ...valid.payload, id: 'different-tank' } },
      { ...valid, revision: 2 }]) {
      const { client, rpc } = clientWithCloud(null, receipt);
      const record = local();
      await expect(syncTankRecord(client, 'owner-1', record)).rejects.toThrow('Local history retained');
      expect(rpc).toHaveBeenCalledOnce();
      expect(record.pending).toBe(true);
      expect(record.lastCloudRevision).toBeUndefined();
    }
  });
});
