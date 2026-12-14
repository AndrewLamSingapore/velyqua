import { beforeEach, describe, expect, it, vi } from 'vitest';

const storage = vi.hoisted(() => ({
  getItem: vi.fn<(key: string) => Promise<string | null>>(),
  setItem: vi.fn<(key: string, value: string) => Promise<void>>()
}));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: storage }));
vi.mock('./sqliteExperimentStore', () => ({ removeUserExperimentDataSqlite: vi.fn() }));

import { loadTankRecordSqlite, saveTankRecordSqlite } from './sqliteTankStore.web';
import { createStarterRecord } from './tankStore';

describe('web account record recovery', () => {
  beforeEach(() => {
    storage.getItem.mockReset();
    storage.setItem.mockReset();
    storage.setItem.mockResolvedValue(undefined);
  });
  it('creates a blank starter only for a genuinely missing record', async () => {
    storage.getItem.mockResolvedValue(null);
    const record = await loadTankRecordSqlite('owner');
    expect(record.tank.volumeLitres).toBeNull();
    expect(record.tank.activities).toEqual([]);
    expect(storage.setItem).toHaveBeenCalledOnce();
  });
  it('preserves damaged or empty storage without replacing it', async () => {
    const starter = createStarterRecord();
    for (const raw of ['', '{bad', 'null', JSON.stringify({ ...starter, pending: 'false' }),
      JSON.stringify({ ...starter, tank: { ...starter.tank, volumeLitres: '90' } })]) {
      storage.getItem.mockResolvedValue(raw);
      await expect(loadTankRecordSqlite('owner')).rejects.toMatchObject({name: 'MalformedLocalDataError'});
      expect(storage.setItem).not.toHaveBeenCalled();
    }
  });
  it('refuses to overwrite malformed existing bytes even with a valid candidate', async () => {
    const candidate = createStarterRecord();
    for (const raw of ['', '{bad', 'null', JSON.stringify({ ...candidate, lastCloudRevision: -1 })]) {
      storage.getItem.mockResolvedValue(raw);
      await expect(saveTankRecordSqlite('owner', candidate)).rejects.toMatchObject({name: 'MalformedLocalDataError'});
      expect(storage.setItem).not.toHaveBeenCalled();
    }
  });
  it('loads valid historical records and refuses malformed writes', async () => {
    const record = { ...createStarterRecord(), tank: { ...createStarterRecord().tank, volumeLitres: 90 } };
    storage.getItem.mockResolvedValue(JSON.stringify(record));
    expect(await loadTankRecordSqlite('owner')).toEqual(record);
    await expect(saveTankRecordSqlite('owner', { ...record, localUpdatedAt: 'bad' })).rejects.toMatchObject({name: 'MalformedLocalDataError'});
    expect(storage.setItem).not.toHaveBeenCalled();
    await saveTankRecordSqlite('owner', record);
    expect(storage.setItem).toHaveBeenCalledOnce();
  });
});
