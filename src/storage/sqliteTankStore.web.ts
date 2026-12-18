import { createAccountStorageFence, createPersistentDeletionMarker, createBrowserAccountCoordinator } from './accountStorageFence';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createStarterRecord, LocalTankRecord } from './tankStore';
import { parseLocalTankRecord } from './localTankValidation';
import { removeUserExperimentDataSqlite } from './sqliteExperimentStore';

const storageFence = createAccountStorageFence();
const coordinate = createBrowserAccountCoordinator(typeof navigator === 'undefined' ? undefined : navigator.locks);
const deletionMarker = createPersistentDeletionMarker(AsyncStorage);

const accountKey = (accountId: string) => `@velyqua/web/${accountId}/primary-tank/v2`;

function requireAccountId(accountId: string): void {
  if (!accountId.trim()) throw new Error('A non-empty authenticated account id is required.');
}

export async function loadTankRecordSqlite(accountId: string): Promise<LocalTankRecord> {
  return storageFence.run(accountId, () => coordinate('tank:' + accountId, async () => {
    requireAccountId(accountId);
    await deletionMarker.requireOpen(accountId);
    const raw = await AsyncStorage.getItem(accountKey(accountId));
    if (raw !== null) return parseLocalTankRecord(raw, 'Web account record');
    const starter = createStarterRecord();
    await AsyncStorage.setItem(accountKey(accountId), JSON.stringify(starter));
    return starter;
  }));
}

export async function saveTankRecordSqlite(
  accountId: string,
  record: LocalTankRecord,
  _options: { enqueue?: boolean; clearOutbox?: boolean } = {}
): Promise<void> {
  return storageFence.run(accountId, () => coordinate('tank:' + accountId, async () => {
    requireAccountId(accountId);
    await deletionMarker.requireOpen(accountId);
    const serialized = JSON.stringify(record);
    parseLocalTankRecord(serialized, 'Record to persist');
    const existing = await AsyncStorage.getItem(accountKey(accountId));
    if (existing !== null) parseLocalTankRecord(existing, 'Existing web account record');
    await AsyncStorage.setItem(accountKey(accountId), serialized);
  }));
}

export async function markTankSyncFailureSqlite(_accountId: string, _message: string): Promise<void> {
  // Web fallback does not maintain the native SQLite outbox.
}

export async function removeUserTankDataSqlite(accountId: string): Promise<void> {
  return storageFence.remove(accountId, () => coordinate('tank:' + accountId, async () => {
    requireAccountId(accountId);
    await deletionMarker.close(accountId);
    await removeUserExperimentDataSqlite(accountId);
    await AsyncStorage.removeItem(accountKey(accountId));
    await deletionMarker.complete(accountId);
  }));
}

/** Resume only a locally recorded, confirmed deletion; never infer deletion from auth failure. */
export async function resumePendingAccountCleanupSqlite(accountId: string, verifyConfirmedDeletion: (accountId: string) => Promise<boolean>): Promise<boolean> {
  requireAccountId(accountId);
  if (!await deletionMarker.needsCleanup(accountId)) return false;
  if (await verifyConfirmedDeletion(accountId) !== true) {
    throw new Error('Confirmed deletion authorization is required for cleanup recovery.');
  }
  await removeUserTankDataSqlite(accountId);
  return true;
}
