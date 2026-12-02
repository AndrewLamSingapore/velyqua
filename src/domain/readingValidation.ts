import type { Reading } from './types';

/** A structural check only: not calibration, species-specific safety, or scientific validation. */
export function usableNitrogenReading(reading: Reading | undefined): reading is Reading {
  return !!reading && ['ammonia', 'nitrite', 'nitrate'].includes(reading.parameter) &&
    reading.unit === 'mg/L' && Number.isFinite(reading.value) && reading.value >= 0 &&
    Number.isFinite(Date.parse(reading.observedAt));
}
