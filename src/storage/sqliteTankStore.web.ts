import AsyncStorage from '@react-native-async-storage/async-storage';
import { createStarterRecord, LocalTankRecord } from './tankStore';
import { parseLocalTankRecord } from './localTankValidation';
import { removeUserExperimentDataSqlite } from './sqliteExperimentStore';

const accountKey = (accountId: string) => `@velyqua/web/${accountId}/primary-tank/v2`;

function requireAccountId(accountId: string): void {
  if (!accountId.trim()) throw new Error('A non-empty authenticated account id is required.');
}

export async function loadTankRecordSqlite(accountId: string): Promise<LocalTankRecord> {
  requireAccountId(accountId);
  const raw = await AsyncStorage.getItem(accountKey(accountId));
  if (raw !== null) return parseLocalTankRecord(raw, 'Web account record');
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
  parseLocalTankRecord(serialized, 'Record to persist');
  const existing = await AsyncStorage.getItem(accountKey(accountId));
  if (existing !== null) parseLocalTankRecord(existing, 'Existing web account record');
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
