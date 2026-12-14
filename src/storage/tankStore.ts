import { createEmptyCustomerTank } from '../domain/tankSetup';
import { Tank } from '../domain/types';

export type LocalTankRecord = {
  schemaVersion: 2;
  tank: Tank;
  localUpdatedAt: string;
  lastSyncedAt?: string;
  lastCloudRevision?: number;
  pending: boolean;
  starter?: boolean;
};

export function createStarterRecord(): LocalTankRecord {
  const tank = createEmptyCustomerTank();
  const now = new Date().toISOString();
  return {
    schemaVersion: 2,
    tank: { ...tank, updatedAt: tank.updatedAt ?? now },
    localUpdatedAt: now,
    pending: true,
    starter: true
  };
}

export function markTankChanged(record: LocalTankRecord, tank: Tank): LocalTankRecord {
  const now = new Date().toISOString();
  return {
    ...record,
    tank: { ...tank, updatedAt: now },
    localUpdatedAt: now,
    pending: true,
    starter: false
  };
}

export function markTankSynced(
  record: LocalTankRecord,
  tank: Tank,
  cloudRevision: number,
  clientUpdatedAt: string
): LocalTankRecord {
  const syncCompletedAt = new Date().toISOString();
  return {
    ...record,
    tank,
    localUpdatedAt: clientUpdatedAt,
    lastSyncedAt: syncCompletedAt,
    lastCloudRevision: cloudRevision,
    pending: false,
    starter: false
  };
}

