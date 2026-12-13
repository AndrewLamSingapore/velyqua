import { describe, expect, it } from 'vitest';
import { aquariumContext, readingAgeLabel, volumeDisplay } from './displayEvidence';
const now = Date.parse('2026-12-09T00:00:00.000Z');
describe('dashboard evidence labels', () => {
  it('distinguishes absent, invalid and future timestamps from current records', () => {
    expect(readingAgeLabel(undefined, now)).toBe('Timestamp not recorded');
    expect(readingAgeLabel('invalid', now)).toBe('Timestamp needs verification');
    expect(readingAgeLabel('2026-12-09T00:00:00.001Z', now)).toContain('Future-dated');
    expect(readingAgeLabel('2026-12-09T00:00:00.000Z', now)).toBe('Less than 1 min ago');
    expect(readingAgeLabel('2026-12-07T00:00:00.000Z', now)).toBe('2 d ago');
  });
  it('uses recorded profile and location without inferring the founding tank context', () => {
    expect(aquariumContext({ profile: 'shrimp', location: { city: 'Wuhan', countryCode: 'CN' } })).toBe('Freshwater shrimp · Wuhan, CN');
    expect(aquariumContext({ profile: 'community' })).toBe('Freshwater community · Location not recorded');
    expect(aquariumContext({ profile: 'toString' })).toBe('Profile not recorded · Location not recorded');
  });
  it('distinguishes gross, estimated, confirmed, unknown and invalid volume bases', () => {
    expect(volumeDisplay({ volumeLitres: 139.4, volumeBasis: 'gross_external_estimate' })).toEqual({ value: '~139.4 L', basis: 'Gross external estimate · not working water volume' });
    expect(volumeDisplay({ volumeLitres: 100, volumeBasis: 'estimated_working_volume' }).basis).toBe('Estimated working volume');
    expect(volumeDisplay({ volumeLitres: 100, volumeBasis: 'confirmed_fill_volume' }).value).toBe('100 L');
    expect(volumeDisplay({ volumeLitres: 100 }).basis).toContain('unconfirmed');
    expect(volumeDisplay({ volumeLitres: NaN }).value).toBe('—');
  });
});
