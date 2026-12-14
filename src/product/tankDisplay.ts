import type { Tank } from '../domain/types';

export const profileLabels: Record<Tank['profile'], string> = {
  unknown: 'Profile not recorded',
  community: 'Freshwater community',
  planted_community: 'Planted freshwater community',
  planted_low_tech: 'Low-tech planted aquarium',
  planted_co2: 'CO2-supplemented planted aquarium',
  shrimp: 'Shrimp aquarium',
  large_exotic: 'Large or specialist fish aquarium'
};

export function tankIdentityLabel(tank: Pick<Tank, 'profile' | 'location'>): string {
  const location = tank.location?.city?.trim() || tank.location?.countryCode?.trim();
  return [profileLabels[tank.profile] || 'Profile not recorded', location].filter(Boolean).join(' · ');
}

export function readingAgeLabel(value?: string, now = Date.now()): string {
  if (!value) return 'No physical reading yet';
  const elapsed = now - Date.parse(value);
  if (!Number.isFinite(elapsed)) return 'Invalid reading date';
  if (elapsed < 0) return 'Future-dated reading';
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} hr ago`;
}

export function tankVolumeLabel(tank: Pick<Tank, 'volumeLitres' | 'volumeBasis'>): string {
  if (tank.volumeLitres === null || !Number.isFinite(tank.volumeLitres) || tank.volumeLitres <= 0) return 'Volume unknown';
  if (tank.volumeBasis === 'gross_external_estimate') return `~${tank.volumeLitres} L gross`;
  return `${tank.volumeBasis === 'confirmed_fill_volume' ? '' : '~'}${tank.volumeLitres} L`;
}
