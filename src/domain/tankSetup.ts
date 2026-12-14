import type { Tank } from './types';

// Preserve the historical account-scoped lookup key so a fresh installation can
// retrieve an existing cloud aquarium. The key is not a claim about its owner.
export function createEmptyCustomerTank(): Tank {
  return {
    id: 'velyqua-founding-tank',
    name: 'My aquarium',
    profile: 'unknown',
    volumeLitres: null,
    readings: [],
    activities: []
  };
}

export function updateTankDetails(tank: Tank, name: string, profile: Tank['profile'], volume: string): Tank {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 100) throw new Error('Enter an aquarium name of 1–100 characters.');
  if (!['unknown','community','planted_community','planted_low_tech','planted_co2','shrimp','large_exotic'].includes(profile)) throw new Error('Select a valid aquarium profile.');
  const raw = volume.trim();
  const litres = raw ? Number(raw) : null;
  if (litres !== null && (!Number.isFinite(litres) || litres <= 0 || !/^\d+(?:\.\d+)?$/.test(raw))) throw new Error('Enter a positive water volume in litres, or leave it blank.');
  return {
    ...tank, name: trimmed, profile, volumeLitres: litres,
    volumeBasis: litres === null ? undefined : litres === tank.volumeLitres ? tank.volumeBasis : 'estimated_working_volume'
  };
}
