import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadTankRecordSqlite, saveTankRecordSqlite } from './sqliteTankStore.web';
import type { LocalTankRecord } from './tankStore';

const storage = vi.hoisted(() => new Map<string, string>());
const key = (id: string) => `@velyqua/web/${id}/primary-tank/v2`;
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {
  getItem: async (name: string) => storage.get(name) ?? null,
  setItem: async (name: string, value: string) => { storage.set(name, value); },
  removeItem: async (name: string) => { storage.delete(name); }
} }));
vi.mock('./sqliteExperimentStore', () => ({ removeUserExperimentDataSqlite: async () => {} }));

const record: LocalTankRecord = { schemaVersion: 2, tank: { id: 'fixture', name: 'Fixture', volumeLitres: 90, profile: 'community', readings: [], activities: [] }, localUpdatedAt: '2026-12-01T00:00:00.000Z', pending: true };

beforeEach(() => storage.clear());
describe('web tank record recovery boundary', () => {
  it.each(['', '{bad-json', 'null', JSON.stringify({ ...record, pending: undefined }), JSON.stringify({ ...record, localUpdatedAt: 'invalid' }), JSON.stringify({ ...record, lastCloudRevision: -1 })])('retains malformed stored bytes: %s', async raw => {
    storage.set(key('a'), raw);
    await expect(loadTankRecordSqlite('a')).rejects.toThrow('No replacement was written');
    await expect(saveTankRecordSqlite('a', record)).rejects.toThrow('No replacement was written');
    expect(storage.get(key('a'))).toBe(raw);
  });
  it('only initializes a missing key and does not replace another account', async () => {
    storage.set(key('b'), JSON.stringify(record));
    const created = await loadTankRecordSqlite('a');
    expect(created.schemaVersion).toBe(2);
    expect(storage.get(key('a'))).toBe(JSON.stringify(created));
    expect(await loadTankRecordSqlite('b')).toEqual(record);
  });
  it('preserves the previous valid record on an invalid candidate save', async () => {
    const raw = JSON.stringify(record);
    storage.set(key('a'), raw);
    await expect(saveTankRecordSqlite('a', { ...record, tank: { ...record.tank, volumeLitres: NaN } })).rejects.toThrow('No replacement was written');
    expect(storage.get(key('a'))).toBe(raw);
  });
  it('saves a valid update without changing another account', async () => {
    const raw = JSON.stringify(record);
    storage.set(key('a'), raw);
    storage.set(key('b'), raw);
    const next = { ...record, tank: { ...record.tank, name: 'Updated' } };
    await saveTankRecordSqlite('a', next);
    expect(await loadTankRecordSqlite('a')).toEqual(next);
    expect(storage.get(key('b'))).toBe(raw);
  });
});
