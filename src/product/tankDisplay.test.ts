import { describe, expect, it } from 'vitest';
import { readingAgeLabel, tankIdentityLabel, tankVolumeLabel } from './tankDisplay';

describe('customer tank display', () => {
  it('uses recorded identity instead of founder aquarium assumptions', () => {
    expect(tankIdentityLabel({ profile: 'shrimp' })).toBe('Shrimp aquarium');
    expect(tankIdentityLabel({ profile: 'community', location: { countryCode: 'CN', city: 'Wuhan' } })).toBe('Freshwater community · Wuhan');
    expect(tankIdentityLabel({ profile: 'planted_community', location: { countryCode: 'SG' } })).toBe('Planted freshwater community · SG');
  });
  it('does not present future or malformed timestamps as fresh readings', () => {
    const now = Date.parse('2026-12-14T10:00:00Z');
    expect(readingAgeLabel('invalid', now)).toBe('Invalid reading date');
    expect(readingAgeLabel('2026-12-14T10:00:01Z', now)).toBe('Future-dated reading');
    expect(readingAgeLabel('2026-12-14T09:59:30Z', now)).toBe('Just now');
    expect(readingAgeLabel('2026-12-14T09:45:00Z', now)).toBe('15 min ago');
    expect(readingAgeLabel('2026-12-14T08:00:00Z', now)).toBe('2 hr ago');
  });
});

it('labels unknown volume and distinguishes gross from confirmed fill volume', () => {
  expect(tankIdentityLabel({profile:'unknown'})).toBe('Profile not recorded');
  expect(tankVolumeLabel({volumeLitres:null})).toBe('Volume unknown');
  expect(tankVolumeLabel({volumeLitres:139.4,volumeBasis:'gross_external_estimate'})).toBe('~139.4 L gross');
  expect(tankVolumeLabel({volumeLitres:90,volumeBasis:'confirmed_fill_volume'})).toBe('90 L');
});
