import AsyncStorage from '@react-native-async-storage/async-storage';
import { createStarterRecord, LocalTankRecord } from './tankStore';
import { removeUserExperimentDataSqlite } from './sqliteExperimentStore';

const accountKey = (accountId: string) => `@velyqua/web/${accountId}/primary-tank/v2`;

function requireAccountId(accountId: string): void {
  if (!accountId.trim()) throw new Error('A non-empty authenticated account id is required.');
}

function parseRecord(raw: string): LocalTankRecord {
  const malformed = () => new Error('Web tank record does not match the supported schema. No replacement was written.');
  let value: LocalTankRecord;
  try { value = JSON.parse(raw) as LocalTankRecord; }
  catch { throw malformed(); }
  const tank = value?.tank;
  if (value?.schemaVersion !== 2 || !tank || typeof tank.id !== 'string' || !tank.id.length ||
      typeof tank.name !== 'string' || !Number.isFinite(tank.volumeLitres) ||
      !Array.isArray(tank.readings) || !Array.isArray(tank.activities) ||
      typeof value.localUpdatedAt !== 'string' || !Number.isFinite(Date.parse(value.localUpdatedAt)) ||
      typeof value.pending !== 'boolean' || (value.lastCloudRevision !== undefined &&
        (!Number.isInteger(value.lastCloudRevision) || value.lastCloudRevision < 0))) {
    throw malformed();
  }
  return value;
}

export async function loadTankRecordSqlite(accountId: string): Promise<LocalTankRecord> {
  requireAccountId(accountId);
  const raw = await AsyncStorage.getItem(accountKey(accountId));
  if (raw !== null) return parseRecord(raw);
  const starter = createStarterRecord();
  await AsyncStorage.setItem(accountKey(accountId), JSON.stringify(starter));
  return starter;
}

export async function saveTankRecordSqlite(
  accountId: string,
  record: LocalTankRecord,
  _options: { enqueue?: boolean; clearOutbox?: boolean } = {}
): Promise<void> {
  requireAccountId(accountId);
  const serialized = JSON.stringify(record);
  parseRecord(serialized);
  const existing = await AsyncStorage.getItem(accountKey(accountId));
  if (existing !== null) parseRecord(existing);
  await AsyncStorage.setItem(accountKey(accountId), serialized);
}

export async function markTankSyncFailureSqlite(_accountId: string, _message: string): Promise<void> {
  // Web fallback does not maintain the native SQLite outbox.
}

export async function removeUserTankDataSqlite(accountId: string): Promise<void> {
  requireAccountId(accountId);
  await Promise.all([
    AsyncStorage.removeItem(accountKey(accountId)),
    removeUserExperimentDataSqlite(accountId),
  ]);
}
