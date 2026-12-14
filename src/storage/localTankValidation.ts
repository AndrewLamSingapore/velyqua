import type { Tank } from '../domain/types';
import type { LocalTankRecord } from './tankStore';

export class MalformedLocalDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MalformedLocalDataError';
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isTank(value: unknown): value is Tank {
  return isRecord(value)
    && typeof value.id === 'string'
    && value.id.length > 0
    && typeof value.name === 'string'
    && (value.volumeLitres === null || (typeof value.volumeLitres === 'number' && Number.isFinite(value.volumeLitres)))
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

