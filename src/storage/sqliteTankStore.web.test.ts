import { beforeEach, describe, expect, it, vi } from 'vitest';

const storage = vi.hoisted(() => ({
  getItem: vi.fn<(key: string) => Promise<string | null>>(),
  setItem: vi.fn<(key: string, value: string) => Promise<void>>(),
  removeItem: vi.fn<(key: string) => Promise<void>>()
}));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: storage }));
vi.hoisted(() => { vi.stubGlobal('navigator', { locks: { request: async (_name: string, task: () => Promise<unknown>) => task() } }); });
vi.mock('./sqliteExperimentStore', () => ({ removeUserExperimentDataSqlite: vi.fn() }));

import { loadTankRecordSqlite, saveTankRecordSqlite, removeUserTankDataSqlite } from './sqliteTankStore.web';
import { createStarterRecord } from './tankStore';

describe('web account record recovery', () => {
  beforeEach(() => {
    storage.getItem.mockReset();
    storage.setItem.mockReset();
    storage.setItem.mockResolvedValue(undefined);
    storage.removeItem.mockReset();
    storage.removeItem.mockResolvedValue(undefined);
  });
  it('creates a blank starter only for a genuinely missing record', async () => {
    storage.getItem.mockImplementation(async key => key.startsWith('@velyqua/deletion-fence/') ? null : null);
    const record = await loadTankRecordSqlite('owner');
    expect(record.tank.volumeLitres).toBeNull();
    expect(record.tank.activities).toEqual([]);
    expect(storage.setItem).toHaveBeenCalledOnce();
  });
  it('preserves damaged or empty storage without replacing it', async () => {
    const starter = createStarterRecord();
    for (const raw of ['', '{bad', 'null', JSON.stringify({ ...starter, pending: 'false' }),
      JSON.stringify({ ...starter, tank: { ...starter.tank, volumeLitres: '90' } })]) {
      storage.getItem.mockImplementation(async key => key.startsWith('@velyqua/deletion-fence/') ? null : raw);
      await expect(loadTankRecordSqlite('owner')).rejects.toMatchObject({name: 'MalformedLocalDataError'});
      expect(storage.setItem).not.toHaveBeenCalled();
    }
  });
  it('refuses to overwrite malformed existing bytes even with a valid candidate', async () => {
    const candidate = createStarterRecord();
    for (const raw of ['', '{bad', 'null', JSON.stringify({ ...candidate, lastCloudRevision: -1 })]) {
      storage.getItem.mockImplementation(async key => key.startsWith('@velyqua/deletion-fence/') ? null : raw);
      await expect(saveTankRecordSqlite('owner', candidate)).rejects.toMatchObject({name: 'MalformedLocalDataError'});
      expect(storage.setItem).not.toHaveBeenCalled();
    }
  });
  it('loads valid historical records and refuses malformed writes', async () => {
    const record = { ...createStarterRecord(), tank: { ...createStarterRecord().tank, volumeLitres: 90 } };
    storage.getItem.mockImplementation(async key => key.startsWith('@velyqua/deletion-fence/') ? null : JSON.stringify(record));
    expect(await loadTankRecordSqlite('owner')).toEqual(record);
    await expect(saveTankRecordSqlite('owner', { ...record, localUpdatedAt: 'bad' })).rejects.toMatchObject({name: 'MalformedLocalDataError'});
    expect(storage.setItem).not.toHaveBeenCalled();
    await saveTankRecordSqlite('owner', record);
    expect(storage.setItem).toHaveBeenCalledOnce();
  });

  it('drains an already-running initialization before confirmed account deletion and blocks resurrection', async () => {
    const account = 'deleted-race-owner';
    let release!: () => void;
    let entered!: () => void;
    const waiting = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    storage.getItem.mockImplementation(async key => key.startsWith('@velyqua/deletion-fence/') ? null : null);
    storage.setItem.mockImplementationOnce(async () => { entered(); await waiting; });
    const loading = loadTankRecordSqlite(account);
    await started;
    const deleting = removeUserTankDataSqlite(account);
    await expect(saveTankRecordSqlite(account, createStarterRecord())).rejects.toThrow('closed for deletion');
    expect(storage.removeItem).not.toHaveBeenCalled();
    release();
    await loading;
    await deleting;
    expect(storage.removeItem).toHaveBeenCalledExactlyOnceWith(`@velyqua/web/${account}/primary-tank/v2`);
    await expect(loadTankRecordSqlite(account)).rejects.toThrow('closed for deletion');
    expect(storage.setItem).toHaveBeenCalledTimes(3);
    expect(storage.setItem).toHaveBeenLastCalledWith(`@velyqua/deletion-fence/v1/${account}`, 'cleaned');
  });
});


it('rejects a persisted deletion marker even without an in-memory fence', async () => {
  storage.getItem.mockReset();
  storage.setItem.mockClear();
  storage.getItem.mockImplementation(async key => key === '@velyqua/deletion-fence/v1/restarted-owner' ? 'closed' : null);
  await expect(loadTankRecordSqlite('restarted-owner')).rejects.toThrow('closed for deletion');
  await expect(saveTankRecordSqlite('restarted-owner', createStarterRecord())).rejects.toThrow('closed for deletion');
  expect(storage.setItem).not.toHaveBeenCalled();
});
