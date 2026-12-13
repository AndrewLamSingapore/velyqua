import AsyncStorage from '@react-native-async-storage/async-storage';
import { Tank } from '../domain/types';
import { removeUserExperimentDataSqlite } from './sqliteExperimentStore';
import { openVelyquaSqlitePort, SqlExecutor, SqlitePort } from './sqliteDatabase';
import { createStarterRecord, LocalTankRecord } from './tankStore';

export type { SqlExecutor, SqlitePort } from './sqliteDatabase';

const LEGACY_TANK_KEY = '@velyqua/tank/v1';
const LEGACY_MIGRATION_OWNER_KEY = '@velyqua/migration/v2-owner';
const legacyAccountKey = (accountId: string) => `@velyqua/user/${accountId}/primary-tank/v2`;

type StoredRecordRow = { record_json: string };
type MigrationClaimRow = { account_id: string };

export type SyncOutboxOperation = {
  operationId: string;
  accountId: string;
  aggregateId: string;
  payloadJson: string;
  attempts: number;
  createdAt: string;
  updatedAt: string;
  lastError: string | null;
};

type OutboxRow = {
  operation_id: string;
  account_id: string;
  aggregate_id: string;
  payload_json: string;
  attempts: number;
  created_at: string;
  updated_at: string;
  last_error: string | null;
};

export class MalformedLocalDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MalformedLocalDataError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isTank(value: unknown): value is Tank {
  return isRecord(value)
    && typeof value.id === 'string'
    && value.id.length > 0
    && typeof value.name === 'string'
    && typeof value.volumeLitres === 'number'
    && Array.isArray(value.readings)
    && Array.isArray(value.activities);
}

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

export function parseLocalTankRecord(raw: string, source: string): LocalTankRecord {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new MalformedLocalDataError(`${source} contains invalid JSON. The source was retained and no replacement was written.`);
  }

  if (!isRecord(value)
    || value.schemaVersion !== 2
    || !isTank(value.tank)
    || !isIsoDate(value.localUpdatedAt)
    || typeof value.pending !== 'boolean'
    || (value.lastCloudRevision !== undefined
      && (!Number.isInteger(value.lastCloudRevision) || Number(value.lastCloudRevision) < 0))) {
    throw new MalformedLocalDataError(`${source} does not match the supported local record schema. The source was retained and no replacement was written.`);
  }

  return value as unknown as LocalTankRecord;
}

function parseLegacyTank(raw: string): Tank {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new MalformedLocalDataError('The legacy tank contains invalid JSON. It was retained and no replacement was written.');
  }
  if (!isTank(value)) {
    throw new MalformedLocalDataError('The legacy tank does not match the supported tank schema. It was retained and no replacement was written.');
  }
  return value;
}

function recordForImportedTank(tank: Tank, now: string): LocalTankRecord {
  return {
    schemaVersion: 2,
    tank: { ...tank, updatedAt: tank.updatedAt ?? now },
    localUpdatedAt: now,
    pending: true,
    starter: false
  };
}

function requireAccountId(accountId: string): void {
  if (!accountId.trim()) throw new Error('A non-empty authenticated account id is required.');
}

function fnv1a(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, canonicalize(value[key])])
    );
  }
  return value;
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

export function deterministicOperationId(accountId: string, record: LocalTankRecord): string {
  const payload = canonicalJson(record);
  return `tank:${accountId}:${record.tank.id}:${record.localUpdatedAt}:${fnv1a(payload)}`;
}

export class AccountSqliteStore {
  constructor(
    private readonly db: SqlitePort,
    private readonly clock: () => string = () => new Date().toISOString()
  ) {}

  async initialize(): Promise<void> {
    await this.db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS account_tank_records (
        account_id TEXT PRIMARY KEY NOT NULL,
        aggregate_id TEXT NOT NULL,
        schema_version INTEGER NOT NULL CHECK (schema_version = 2),
        record_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sync_outbox (
        operation_id TEXT PRIMARY KEY NOT NULL,
        account_id TEXT NOT NULL,
        aggregate_id TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_error TEXT,
        FOREIGN KEY (account_id) REFERENCES account_tank_records(account_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS sync_outbox_account_order
        ON sync_outbox(account_id, created_at, operation_id);

      CREATE TABLE IF NOT EXISTS migration_claims (
        source_key TEXT PRIMARY KEY NOT NULL,
        account_id TEXT NOT NULL,
        imported_at TEXT NOT NULL
      );

      PRAGMA user_version = 1;
    `);
  }

  async load(accountId: string): Promise<LocalTankRecord | null> {
    requireAccountId(accountId);
    const snapshot: { loaded: LocalTankRecord | null; operationCount: number } = {
      loaded: null,
      operationCount: 0
    };
    await this.db.withExclusiveTransactionAsync(async (transaction) => {
      const row = await transaction.getFirstAsync<StoredRecordRow>(
        'SELECT record_json FROM account_tank_records WHERE account_id = ? LIMIT 1',
        accountId
      );
      snapshot.loaded = row ? parseLocalTankRecord(row.record_json, 'SQLite account record') : null;
      const count = await transaction.getFirstAsync<{ operation_count: number }>(
        'SELECT COUNT(*) AS operation_count FROM sync_outbox WHERE account_id = ?',
        accountId
      );
      snapshot.operationCount = Number(count?.operation_count ?? 0);
    });
    if (!snapshot.loaded && snapshot.operationCount > 0) {
      throw new MalformedLocalDataError('The sync outbox exists without its SQLite record. No data was replaced; recovery review is required.');
    }
    if (snapshot.loaded && snapshot.loaded.pending !== (snapshot.operationCount > 0)) {
      throw new MalformedLocalDataError('The SQLite record and sync outbox disagree. No data was replaced; recovery review is required.');
    }
    return snapshot.loaded;
  }

  private async writeRecord(executor: SqlExecutor, accountId: string, record: LocalTankRecord): Promise<void> {
    await executor.runAsync(
      `INSERT INTO account_tank_records
        (account_id, aggregate_id, schema_version, record_json, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(account_id) DO UPDATE SET
         aggregate_id = excluded.aggregate_id,
         schema_version = excluded.schema_version,
         record_json = excluded.record_json,
         updated_at = excluded.updated_at`,
      accountId,
      record.tank.id,
      record.schemaVersion,
      JSON.stringify(record),
      record.localUpdatedAt
    );
  }

  private async enqueue(executor: SqlExecutor, accountId: string, record: LocalTankRecord): Promise<void> {
    const now = this.clock();
    const operationId = deterministicOperationId(accountId, record);
    await executor.runAsync(
      `INSERT OR IGNORE INTO sync_outbox
        (operation_id, account_id, aggregate_id, payload_json, attempts, created_at, updated_at, last_error)
       VALUES (?, ?, ?, ?, 0, ?, ?, NULL)`,
      operationId,
      accountId,
      record.tank.id,
      canonicalJson(record.tank),
      now,
      now
    );
  }

  async persist(
    accountId: string,
    record: LocalTankRecord,
    options: { enqueue: boolean; clearOutbox?: boolean } = { enqueue: true }
  ): Promise<void> {
    requireAccountId(accountId);
    parseLocalTankRecord(JSON.stringify(record), 'Record to persist');
    await this.db.withExclusiveTransactionAsync(async (transaction) => {
      await this.writeRecord(transaction, accountId, record);
      if (options.clearOutbox) {
        await transaction.runAsync(
          'DELETE FROM sync_outbox WHERE account_id = ? AND aggregate_id = ?',
          accountId,
          record.tank.id
        );
      }
      if (options.enqueue) await this.enqueue(transaction, accountId, record);
    });
  }

  async importInitial(
    accountId: string,
    candidate: LocalTankRecord,
    sourceKey?: string
  ): Promise<LocalTankRecord> {
    requireAccountId(accountId);
    parseLocalTankRecord(JSON.stringify(candidate), 'Import candidate');
    let selected = candidate;
    await this.db.withExclusiveTransactionAsync(async (transaction) => {
      const existing = await transaction.getFirstAsync<StoredRecordRow>(
        'SELECT record_json FROM account_tank_records WHERE account_id = ? LIMIT 1',
        accountId
      );
      if (existing) {
        selected = parseLocalTankRecord(existing.record_json, 'SQLite account record');
        return;
      }

      if (sourceKey) {
        const claim = await transaction.getFirstAsync<MigrationClaimRow>(
          'SELECT account_id FROM migration_claims WHERE source_key = ? LIMIT 1',
          sourceKey
        );
        if (claim && claim.account_id !== accountId) selected = createStarterRecord();
      }

      await this.writeRecord(transaction, accountId, selected);
      if (selected.pending) await this.enqueue(transaction, accountId, selected);
      if (sourceKey) {
        await transaction.runAsync(
          'INSERT OR IGNORE INTO migration_claims (source_key, account_id, imported_at) VALUES (?, ?, ?)',
          sourceKey,
          accountId,
          this.clock()
        );
      }
    });
    return selected;
  }

  async listPending(accountId: string): Promise<SyncOutboxOperation[]> {
    requireAccountId(accountId);
    const rows = await this.db.getAllAsync<OutboxRow>(
      `SELECT operation_id, account_id, aggregate_id, payload_json, attempts,
              created_at, updated_at, last_error
       FROM sync_outbox
       WHERE account_id = ?
       ORDER BY created_at ASC, operation_id ASC`,
      accountId
    );
    return rows.map((row) => ({
      operationId: row.operation_id,
      accountId: row.account_id,
      aggregateId: row.aggregate_id,
      payloadJson: row.payload_json,
      attempts: row.attempts,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastError: row.last_error
    }));
  }

  async markFailure(accountId: string, message: string): Promise<void> {
    requireAccountId(accountId);
    await this.db.runAsync(
      `UPDATE sync_outbox
       SET attempts = attempts + 1, last_error = ?, updated_at = ?
       WHERE account_id = ?`,
      message.slice(0, 500),
      this.clock(),
      accountId
    );
  }

  async legacyMigrationOwner(): Promise<string | null> {
    const claim = await this.db.getFirstAsync<MigrationClaimRow>(
      'SELECT account_id FROM migration_claims WHERE source_key = ? LIMIT 1', LEGACY_TANK_KEY
    );
    return claim?.account_id ?? null;
  }

  async deleteAccount(accountId: string, legacyMarkerOwner: string | null = null): Promise<void> {
    requireAccountId(accountId);
    await this.db.withExclusiveTransactionAsync(async (transaction) => {
      // Keep a non-identifying consumed-source marker even if AsyncStorage cleanup
      // is interrupted. An empty owner is never an authenticated account id.
      if (legacyMarkerOwner === accountId) {
        await transaction.runAsync(
          'INSERT OR IGNORE INTO migration_claims (source_key, account_id, imported_at) VALUES (?, ?, ?)',
          LEGACY_TANK_KEY, '', this.clock()
        );
      }
      await transaction.runAsync(
        'UPDATE migration_claims SET account_id = ? WHERE source_key = ? AND account_id = ?',
        '', LEGACY_TANK_KEY, accountId
      );
      await transaction.runAsync('DELETE FROM sync_outbox WHERE account_id = ?', accountId);
      await transaction.runAsync('DELETE FROM account_tank_records WHERE account_id = ?', accountId);
      await transaction.runAsync('DELETE FROM migration_claims WHERE account_id = ?', accountId);
    });
  }
}

let storePromise: Promise<AccountSqliteStore> | undefined;

async function openStore(): Promise<AccountSqliteStore> {
  if (!storePromise) {
    storePromise = (async () => {
      const database = await openVelyquaSqlitePort();
      const store = new AccountSqliteStore(database);
      await store.initialize();
      return store;
    })().catch((error) => {
      storePromise = undefined;
      throw error;
    });
  }
  return storePromise;
}

async function readImportCandidate(accountId: string, store: AccountSqliteStore): Promise<{
  record: LocalTankRecord;
  sourceKey?: string;
}> {
  const scopedKey = legacyAccountKey(accountId);
  const scopedRaw = await AsyncStorage.getItem(scopedKey);
  if (scopedRaw !== null) {
    return { record: parseLocalTankRecord(scopedRaw, scopedKey), sourceKey: scopedKey };
  }

  const claim = await store.legacyMigrationOwner();
  const marker = await AsyncStorage.getItem(LEGACY_MIGRATION_OWNER_KEY);
  // Honor both the old migration marker and the transactional claim. A consumed
  // or other-owner source is not parsed or copied into this owner's account.
  if ((claim !== null && claim !== accountId) || (marker !== null && marker !== accountId)) {
    return { record: createStarterRecord() };
  }
  const legacyRaw = await AsyncStorage.getItem(LEGACY_TANK_KEY);
  if (legacyRaw !== null) {
    const now = new Date().toISOString();
    return {
      record: recordForImportedTank(parseLegacyTank(legacyRaw), now),
      sourceKey: LEGACY_TANK_KEY
    };
  }

  return { record: createStarterRecord() };
}

export async function loadTankRecordSqlite(accountId: string): Promise<LocalTankRecord> {
  const store = await openStore();
  const existing = await store.load(accountId);
  if (existing) return existing;
  const candidate = await readImportCandidate(accountId, store);
  const imported = await store.importInitial(accountId, candidate.record, candidate.sourceKey);
  // Tank ids are not owner identities. Only the transactional source claim can
  // establish ownership, including when both tanks use the same starter id.
  if (candidate.sourceKey === LEGACY_TANK_KEY && await store.legacyMigrationOwner() === accountId) {
    await AsyncStorage.setItem(LEGACY_MIGRATION_OWNER_KEY, accountId);
  }
  return imported;
}

export async function saveTankRecordSqlite(
  accountId: string,
  record: LocalTankRecord,
  options: { enqueue?: boolean; clearOutbox?: boolean } = {}
): Promise<void> {
  const store = await openStore();
  await store.persist(accountId, record, {
    enqueue: options.enqueue ?? record.pending,
    clearOutbox: options.clearOutbox
  });
}

export async function markTankSyncFailureSqlite(accountId: string, message: string): Promise<void> {
  const store = await openStore();
  await store.markFailure(accountId, message);
}

export async function removeUserTankDataSqlite(accountId: string): Promise<void> {
  requireAccountId(accountId);
  const store = await openStore();
  const marker = await AsyncStorage.getItem(LEGACY_MIGRATION_OWNER_KEY);
  const claim = await store.legacyMigrationOwner();
  const legacyRaw = await AsyncStorage.getItem(LEGACY_TANK_KEY);
  // Contradictory historic ownership cannot authorize erasing the shared bytes.
  if (legacyRaw !== null && (claim === accountId || marker === accountId) &&
      claim !== null && marker !== null && claim !== marker) {
    throw new MalformedLocalDataError('Legacy migration ownership conflicts. Shared data was retained for recovery review.');
  }
  const ownsLegacy = claim === accountId || (claim === null && marker === accountId);
  await removeUserExperimentDataSqlite(accountId);
  // Remove scoped legacy copies before deleting the authoritative SQLite row.
  // If this fails, the SQLite tank and outbox are still intact.
  await AsyncStorage.removeItem(legacyAccountKey(accountId));
  if (ownsLegacy) await AsyncStorage.removeItem(LEGACY_TANK_KEY);
  await store.deleteAccount(accountId, marker);
  if (marker === accountId) await AsyncStorage.removeItem(LEGACY_MIGRATION_OWNER_KEY);
}
