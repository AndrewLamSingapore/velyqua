import {
  Activity,
  CareTask,
  EquipmentRecord,
  LivestockRecord,
  PhotoRecord,
  PlantRecord,
  Reading,
  Tank
} from '../domain/types';

const millis = (value?: string) => {
  const parsed = value ? Date.parse(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
};

const readingTime = (item: Reading) => millis(item.updatedAt ?? item.observedAt);
const activityTime = (item: Activity) => millis(item.updatedAt ?? item.occurredAt);
const recordTime = (item: { updatedAt?: string }) => millis(item.updatedAt);
const photoTime = (item: PhotoRecord) => millis(item.updatedAt ?? item.capturedAt);

// Persisted tank documents are JSON records. Compare values independently of
// property insertion order; do not silently choose one side of an ambiguous edit.
function canonicalRecord(value: unknown): string {
  return JSON.stringify(value, (_key, child: unknown) => {
    if (child === null || typeof child !== 'object' || Array.isArray(child)) return child;
    const record = child as Record<string, unknown>;
    return Object.fromEntries(Object.keys(record).sort().map(key => [key, record[key]]));
  }) ?? 'undefined';
}

export class TankMergeConflict extends Error {
  constructor() {
    super('Conflicting records have incompatible identities or the same timestamp. Sync paused; both stored versions are retained.');
    this.name = 'TankMergeConflict';
  }
}

function mergeById<T extends { id: string }>(left: T[], right: T[], getTime: (item: T) => number): T[] {
  const merged = new Map<string, { item: T; conflict: boolean }>();
  for (const item of [...left, ...right]) {
    const existing = merged.get(item.id);
    if (!existing || getTime(item) > getTime(existing.item)) {
      merged.set(item.id, { item, conflict: false });
    } else if (getTime(item) === getTime(existing.item) &&
      canonicalRecord(item) !== canonicalRecord(existing.item)) {
      existing.conflict = true;
    }
  }
  if ([...merged.values()].some(entry => entry.conflict)) throw new TankMergeConflict();
  return [...merged.values()].map(entry => entry.item).sort((a, b) =>
    getTime(b) - getTime(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function tankMetadata(tank: Tank) {
  const { readings, activities, livestock, plants, equipment, photos, careTasks, updatedAt, ...metadata } = tank;
  return metadata;
}

export function mergeTankSnapshots(local: Tank, cloud: Tank): Tank {
  if (local.id !== cloud.id ||
      (millis(local.updatedAt) === millis(cloud.updatedAt) &&
       canonicalRecord(tankMetadata(local)) !== canonicalRecord(tankMetadata(cloud)))) {
    throw new TankMergeConflict();
  }
  const localIsNewest = millis(local.updatedAt) >= millis(cloud.updatedAt);
  const newest = localIsNewest ? local : cloud;
  return {
    ...newest,
    id: local.id,
    readings: mergeById(local.readings, cloud.readings, readingTime),
    activities: mergeById(local.activities, cloud.activities, activityTime),
    livestock: mergeById<LivestockRecord>(local.livestock ?? [], cloud.livestock ?? [], recordTime),
    plants: mergeById<PlantRecord>(local.plants ?? [], cloud.plants ?? [], recordTime),
    equipment: mergeById<EquipmentRecord>(local.equipment ?? [], cloud.equipment ?? [], recordTime),
    photos: mergeById<PhotoRecord>(local.photos ?? [], cloud.photos ?? [], photoTime),
    careTasks: mergeById<CareTask>(local.careTasks ?? [], cloud.careTasks ?? [], recordTime),
    updatedAt: new Date(Math.max(millis(local.updatedAt), millis(cloud.updatedAt), Date.now())).toISOString()
  };
}
