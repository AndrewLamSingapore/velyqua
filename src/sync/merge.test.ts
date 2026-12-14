import { describe, expect, it } from 'vitest';
import { Reading, Tank } from '../domain/types';
import { mergeTankSnapshots, TankMergeConflict } from './merge';

const base = (updatedAt: string): Tank => ({
  id: 'tank-1',
  name: 'River',
  volumeLitres: 90,
  profile: 'community',
  readings: [],
  activities: [],
  updatedAt
});

describe('mergeTankSnapshots', () => {
  it('keeps independent offline records from both devices', () => {
    const local = base('2026-08-13T10:00:00.000Z');
    local.readings = [{ id: 'local', parameter: 'nitrate', value: 20, unit: 'mg/L', observedAt: '2026-08-13T10:00:00.000Z', method: 'manual' }];
    const cloud = base('2026-08-13T09:00:00.000Z');
    cloud.activities = [{ id: 'cloud', type: 'feeding', occurredAt: '2026-08-13T09:00:00.000Z' }];

    const merged = mergeTankSnapshots(local, cloud);
    expect(merged.readings.map((item) => item.id)).toEqual(['local']);
    expect(merged.activities.map((item) => item.id)).toEqual(['cloud']);
    expect(merged.name).toBe('River');
  });

  it('uses the newer version when the same log id changed', () => {
    const local = base('2026-08-13T10:00:00.000Z');
    local.readings = [{ id: 'same', parameter: 'ph', value: 6.8, unit: 'pH', observedAt: '2026-08-13T08:00:00.000Z', updatedAt: '2026-08-13T08:30:00.000Z', method: 'manual' }];
    const cloud = base('2026-08-13T09:00:00.000Z');
    cloud.readings = [{ id: 'same', parameter: 'ph', value: 7, unit: 'pH', observedAt: '2026-08-13T08:00:00.000Z', updatedAt: '2026-08-13T09:30:00.000Z', method: 'manual' }];

    expect(mergeTankSnapshots(local, cloud).readings[0]?.value).toBe(7);
  });

  it('preserves independently added operating-system records', () => {
    const local = base('2026-08-13T10:00:00.000Z');
    local.livestock = [{ id: 'fish-1', commonName: 'Harlequin rasbora', quantity: 10, status: 'active', updatedAt: '2026-08-13T10:00:00.000Z' }];
    const cloud = base('2026-08-13T09:00:00.000Z');
    cloud.plants = [{ id: 'plant-1', commonName: 'Java fern', status: 'active', updatedAt: '2026-08-13T09:00:00.000Z' }];
    cloud.equipment = [{ id: 'filter-1', name: 'Canister filter', category: 'filter', status: 'active', updatedAt: '2026-08-13T09:00:00.000Z' }];

    const merged = mergeTankSnapshots(local, cloud);
    expect(merged.livestock?.map((item) => item.id)).toEqual(['fish-1']);
    expect(merged.plants?.map((item) => item.id)).toEqual(['plant-1']);
    expect(merged.equipment?.map((item) => item.id)).toEqual(['filter-1']);
  });
});

describe('equal-timestamp synchronization', () => {
  const stamp = '2026-08-13T10:00:00.000Z';
  it('pauses rather than silently selecting divergent records in either merge order', () => {
    const left = base(stamp);
    const right = base(stamp);
    const reading: Reading = { id: 'same', parameter: 'nitrite', value: 0, unit: 'mg/L', observedAt: stamp, method: 'manual' };
    left.readings = [reading];
    right.readings = [{ ...reading, value: 0.37 }];
    expect(() => mergeTankSnapshots(left, right)).toThrow(TankMergeConflict);
    expect(() => mergeTankSnapshots(right, left)).toThrow(TankMergeConflict);
    expect(left.readings[0]?.value).toBe(0);
    expect(right.readings[0]?.value).toBe(0.37);
  });
  it('accepts identical records regardless of property order', () => {
    const left = base(stamp);
    const right = base(stamp);
    left.activities = [{ id: 'same', type: 'feeding', occurredAt: stamp }];
    right.activities = [{ occurredAt: stamp, type: 'feeding', id: 'same' }];
    expect(mergeTankSnapshots(left, right).activities).toHaveLength(1);
  });
  it('does not let superseded equal-time conflicts block a later revision', () => {
    const left = base(stamp);
    const right = base(stamp);
    left.activities = [{ id: 'same', type: 'feeding', occurredAt: stamp },
      { id: 'same', type: 'observation', occurredAt: stamp }];
    right.activities = [{ id: 'same', type: 'feeding', occurredAt: '2026-08-13T11:00:00.000Z' }];
    expect(mergeTankSnapshots(left, right).activities).toEqual(right.activities);
  });
});

describe('aquarium metadata merge integrity', () => {
  const stamp = '2026-08-13T10:00:00.000Z';
  it('does not silently discard equally dated edits to aquarium identity or volume', () => {
    const local = base(stamp);
    for (const cloud of [{ ...local, name: 'Other name' }, { ...local, volumeLitres: null }, { ...local, profile: 'shrimp' as const }]) {
      expect(() => mergeTankSnapshots(local, cloud)).toThrow(TankMergeConflict);
      expect(() => mergeTankSnapshots(cloud, local)).toThrow(TankMergeConflict);
    }
  });
  it('does not merge distinct tank identities', () => {
    expect(() => mergeTankSnapshots(base(stamp), { ...base('2026-08-13T11:00:00.000Z'), id: 'different' })).toThrow(TankMergeConflict);
  });
  it('retains newer metadata and independent equally dated logs', () => {
    const local = base(stamp);
    const cloud = { ...local, name: 'New name', updatedAt: '2026-08-13T11:00:00.000Z' };
    expect(mergeTankSnapshots(local, cloud).name).toBe('New name');
    const a = { ...local, activities: [{id:'a',type:'feeding' as const,occurredAt:stamp}] };
    const b = { ...local, activities: [{id:'b',type:'observation' as const,occurredAt:stamp}] };
    expect(mergeTankSnapshots(a,b).activities.map(item=>item.id)).toEqual(['a','b']);
  });
});
