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

function mergeById<T extends { id: string }>(left: T[], right: T[], getTime: (item: T) => number): T[] {
  const merged = new Map<string, T>();
  for (const item of [...left, ...right]) {
    const existing = merged.get(item.id);
    if (!existing || getTime(item) >= getTime(existing)) merged.set(item.id, item);
  }
  return [...merged.values()].sort((a, b) => getTime(b) - getTime(a));
}

// Equal-version observation conflicts cannot be resolved by array order. Keep
// both input snapshots untouched and stop sync before an upload or local write.
function observationJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      return Object.fromEntries(Object.entries(item).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
    }
    return item;
  });
}

function mergeObservations<T extends { id: string }>(left: T[], right: T[], getTime: (item: T) => number): T[] {
  const versions = new Map<string, Map<number, string>>();
  for (const item of [...left, ...right]) {
    const timestamp = getTime(item);
    const byTime = versions.get(item.id) ?? new Map<number, string>();
    const content = observationJson(item);
    if (byTime.has(timestamp) && byTime.get(timestamp) !== content) {
      throw new Error('Conflicting observation versions need review. Sync stopped without merging these snapshots.');
    }
    byTime.set(timestamp, content);
    versions.set(item.id, byTime);
  }
  return mergeById(left, right, getTime);
}

export function mergeTankSnapshots(local: Tank, cloud: Tank): Tank {
  if (local.id !== cloud.id) throw new Error('Tank identity mismatch. Sync stopped without merging these snapshots.');
  const localIsNewest = millis(local.updatedAt) >= millis(cloud.updatedAt);
  const newest = localIsNewest ? local : cloud;
  return {
    ...newest,
    id: local.id,
    readings: mergeObservations(local.readings, cloud.readings, readingTime),
    activities: mergeObservations(local.activities, cloud.activities, activityTime),
    livestock: mergeById<LivestockRecord>(local.livestock ?? [], cloud.livestock ?? [], recordTime),
    plants: mergeById<PlantRecord>(local.plants ?? [], cloud.plants ?? [], recordTime),
    equipment: mergeById<EquipmentRecord>(local.equipment ?? [], cloud.equipment ?? [], recordTime),
    photos: mergeById<PhotoRecord>(local.photos ?? [], cloud.photos ?? [], photoTime),
    careTasks: mergeById<CareTask>(local.careTasks ?? [], cloud.careTasks ?? [], recordTime),
    updatedAt: new Date(Math.max(millis(local.updatedAt), millis(cloud.updatedAt), Date.now())).toISOString()
  };
}
