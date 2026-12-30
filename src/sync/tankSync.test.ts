import { describe, expect, it, vi } from 'vitest';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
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

function ownerAuth() {
  return {
    getSession: vi.fn().mockResolvedValue({ data: { session: { user: { id: 'owner-1' }, access_token: 'fixture-owner-token' } }, error: null }),
    getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'owner-1' } }, error: null })
  };
}

function clientWithCloud(row: unknown, receipt: unknown = cloudRow()) {
  const maybeSingle = vi.fn().mockResolvedValue({ data: row, error: null });
  const readHeader = vi.fn().mockReturnValue({ maybeSingle });
  const eq2 = vi.fn().mockReturnValue({ setHeader: readHeader });
  const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
  const select = vi.fn().mockReturnValue({ eq: eq1 });
  const from = vi.fn().mockReturnValue({ select });
  const single = vi.fn().mockResolvedValue({
    data: receipt,
    error: null
  });
  const writeHeader = vi.fn().mockReturnValue({ single });
  const rpc = vi.fn().mockReturnValue({ setHeader: writeHeader });
  const auth = ownerAuth();
  return { client: { from, rpc, auth } as unknown as SupabaseClient, rpc, auth, readHeader, writeHeader, single };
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
    const readHeader = vi.fn().mockReturnValue({ maybeSingle });
    const eq2 = vi.fn().mockReturnValue({ setHeader: readHeader });
    const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
    const select = vi.fn().mockReturnValue({ eq: eq1 });
    const from = vi.fn().mockReturnValue({ select });
    const single = vi.fn()
      .mockResolvedValueOnce({ data: null, error: { code: '40001', message: 'Cloud record changed' } })
      .mockImplementationOnce(() => Promise.resolve({
        data: { ...cloudRow(), payload: competingTank, client_updated_at: '2026-08-13T10:31:00.000Z', revision: 3 },
        error: null
      }));
    const writeHeader = vi.fn().mockReturnValue({ single });
    const rpc = vi.fn().mockReturnValue({ setHeader: writeHeader });
    const record = { ...local(), lastCloudRevision: 1 };
    const outcome = await (await import('./tankSync')).syncTankRecordWithRetry(
      { from, rpc, auth: ownerAuth() } as unknown as SupabaseClient,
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
  const readHeader = vi.fn().mockReturnValue({ maybeSingle });
  const eq2 = vi.fn().mockReturnValue({ setHeader: readHeader });
  const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
  const select = vi.fn().mockReturnValue({ eq: eq1 });
  const from = vi.fn().mockReturnValue({ select });
  const single = vi.fn().mockResolvedValue({ data: null, error: { code: '40001', message: 'Cloud record changed' } });
  const writeHeader = vi.fn().mockReturnValue({ single });
  const rpc = vi.fn().mockReturnValue({ setHeader: writeHeader });
  const outcome = await (await import('./tankSync')).syncTankRecordWithRetry(
    { from, rpc, auth: ownerAuth() } as unknown as SupabaseClient, 'owner-1', starter
  );
  expect(outcome.direction).toBe('downloaded');
  expect(outcome.record.tank).toEqual(cloudTank);
  expect(outcome.record.pending).toBe(false);
  expect(outcome.record.starter).toBe(false);
  expect(rpc).toHaveBeenCalledTimes(1);
});

it('binds the verified owner token to both read and write requests', async () => {
  const { client, auth, readHeader, writeHeader } = clientWithCloud(null);
  await syncTankRecord(client, 'owner-1', local());
  expect(auth.getUser).toHaveBeenCalledWith('fixture-owner-token');
  expect(readHeader).toHaveBeenCalledWith('Authorization', 'Bearer fixture-owner-token');
  expect(writeHeader).toHaveBeenCalledWith('Authorization', 'Bearer fixture-owner-token');
});

it('refuses a session switched between the read and the write', async () => {
  const { client, auth, rpc } = clientWithCloud(null);
  auth.getSession.mockResolvedValueOnce({ data: { session: { user: { id: 'owner-1' }, access_token: 'fixture-owner-token' } }, error: null });
  auth.getSession.mockResolvedValueOnce({ data: { session: { user: { id: 'owner-2' }, access_token: 'fixture-other-token' } }, error: null });
  await expect(syncTankRecord(client, 'owner-1', local())).rejects.toThrow('account changed');
  expect(rpc).not.toHaveBeenCalled();
});

it('refuses a token verified as a different owner before sending any data', async () => {
  const { client, auth, readHeader, rpc } = clientWithCloud(null);
  auth.getUser.mockResolvedValueOnce({ data: { user: { id: 'owner-2' } }, error: null });
  await expect(syncTankRecord(client, 'owner-1', local())).rejects.toThrow('account changed');
  expect(readHeader).not.toHaveBeenCalled();
  expect(rpc).not.toHaveBeenCalled();
});

it('refuses an unexpected owner in the cloud write receipt', async () => {
  const { client, single } = clientWithCloud(null);
  single.mockResolvedValueOnce({ data: { id: 'tank-1', user_id: 'owner-2', payload: local().tank, revision: 1 }, error: null });
  await expect(syncTankRecord(client, 'owner-1', local())).rejects.toThrow('Local history retained');
});

describe('installed Supabase SDK account-bound transport', () => {
  function transportFixture(switchOnVerification: number) {
    const calls: { path: string; authorization: string | null; method: string }[] = [];
    let activeOwner = 'owner-1';
    let verifications = 0;
    const client = createClient('https://sync-fixture.invalid', 'fixture-public-key', {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: async (input, init) => {
          const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
          const headers = new Headers(init?.headers);
          calls.push({ path: url.pathname, authorization: headers.get('Authorization'), method: init?.method ?? 'GET' });
          if (url.pathname === '/rest/v1/tank_documents') {
            return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
          }
          if (url.pathname === '/rest/v1/rpc/save_tank_document') {
            return new Response(JSON.stringify({
              id: 'tank-1', user_id: 'owner-1', payload: local().tank,
              revision: 1, client_updated_at: local().localUpdatedAt, updated_at: local().localUpdatedAt
            }), { status: 200, headers: { 'Content-Type': 'application/json' } });
          }
          throw new Error('Unexpected fixture transport path: ' + url.pathname);
        }
      }
    });
    vi.spyOn(client.auth, 'getSession').mockImplementation(async () => ({
      data: { session: { user: { id: activeOwner }, access_token: 'fixture-' + activeOwner } },
      error: null
    }) as Awaited<ReturnType<typeof client.auth.getSession>>);
    vi.spyOn(client.auth, 'getUser').mockImplementation(async token => {
      const verifiedOwner = token === 'fixture-owner-1' ? 'owner-1' : 'owner-2';
      if (++verifications === switchOnVerification) activeOwner = 'owner-2';
      return { data: { user: { id: verifiedOwner } }, error: null } as Awaited<ReturnType<typeof client.auth.getUser>>;
    });
    return { client, calls, activeOwner: () => activeOwner };
  }

  it('retains the verified write Authorization header when the shared SDK session changes before dispatch', async () => {
    const fixture = transportFixture(2);
    const outcome = await syncTankRecord(fixture.client, 'owner-1', local());
    expect(fixture.activeOwner()).toBe('owner-2');
    expect(outcome.record.pending).toBe(false);
    expect(fixture.calls).toEqual([
      { path: '/rest/v1/tank_documents', authorization: 'Bearer fixture-owner-1', method: 'GET' },
      { path: '/rest/v1/rpc/save_tank_document', authorization: 'Bearer fixture-owner-1', method: 'POST' }
    ]);
  });

  it('retains the verified read header and refuses a subsequent write under the changed account', async () => {
    const fixture = transportFixture(1);
    await expect(syncTankRecord(fixture.client, 'owner-1', local())).rejects.toThrow('account changed');
    expect(fixture.calls).toEqual([
      { path: '/rest/v1/tank_documents', authorization: 'Bearer fixture-owner-1', method: 'GET' }
    ]);
  });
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

describe('active owner lifecycle fence', () => {
  it('rejects an inactive view before requesting authorization', async () => {
    const { client, auth, rpc } = clientWithCloud(null);
    await expect(syncTankRecord(client, 'owner-1', local(), () => false)).rejects.toThrow('account changed');
    expect(auth.getSession).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('rejects view retirement while verifying the owner before dispatch', async () => {
    const { client, auth, readHeader, rpc } = clientWithCloud(null);
    let active = true;
    auth.getUser.mockImplementationOnce(async () => {
      active = false;
      return { data: { user: { id: 'owner-1' } }, error: null };
    });
    await expect(syncTankRecord(client, 'owner-1', local(), () => active)).rejects.toThrow('account changed');
    expect(readHeader).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('does not apply a write receipt returned after view retirement', async () => {
    const { client, single } = clientWithCloud(null);
    let active = true;
    const record = local();
    single.mockImplementationOnce(async () => {
      active = false;
      return { data: cloudRow(), error: null };
    });
    await expect(syncTankRecord(client, 'owner-1', record, () => active)).rejects.toThrow('account changed');
    expect(record.pending).toBe(true);
    expect(record.lastCloudRevision).toBeUndefined();
  });
});
