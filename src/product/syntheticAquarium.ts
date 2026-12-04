import { evaluateTank, previewWaterChange } from '../domain/decisionEngine';
import type { Reading, Tank } from '../domain/types';

export type SyntheticScenario = 'baseline' | 'missing' | 'stale' | 'nitrite' | 'nitrate';
export const syntheticScenarios: readonly { id: SyntheticScenario; label: string }[] = [
  { id: 'baseline', label: 'Complete tests' }, { id: 'missing', label: 'Missing nitrite' },
  { id: 'stale', label: 'Stale nitrite' }, { id: 'nitrite', label: 'Positive nitrite' },
  { id: 'nitrate', label: 'Elevated nitrate' }
];

export function syntheticAquarium(scenario: SyntheticScenario, percentage: number, sourceNitrate: number) {
  if (!syntheticScenarios.some(item => item.id === scenario)) throw new RangeError('Unknown teaching scenario');
  if (!Number.isFinite(sourceNitrate) || sourceNitrate < 0 || sourceNitrate > 100) throw new RangeError('Invalid synthetic source nitrate');
  if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) throw new RangeError('Invalid synthetic change percentage');
  const now = Date.now();
  const fresh = new Date(now - 3600000).toISOString();
  const readings: Reading[] = [
    { id: 'lab-a', parameter: 'ammonia', value: 0, unit: 'mg/L', observedAt: fresh, method: 'synthetic fixture', sampleSource: 'tank' },
    { id: 'lab-i', parameter: 'nitrite', value: scenario === 'nitrite' ? 0.25 : 0, unit: 'mg/L', observedAt: scenario === 'stale' ? new Date(now - 169 * 3600000).toISOString() : fresh, method: 'synthetic fixture', sampleSource: 'tank' },
    { id: 'lab-n', parameter: 'nitrate', value: scenario === 'nitrate' ? 60 : 30, unit: 'mg/L', observedAt: fresh, method: 'synthetic fixture', sampleSource: 'tank' }
  ].filter(item => !(scenario === 'missing' && item.parameter === 'nitrite')) as Reading[];
  const tank: Tank = { id: 'synthetic-only', name: 'Fictional teaching tank', volumeLitres: 100, profile: 'community', readings, activities: [], sourceWaterNitrate: sourceNitrate };
  return { readings, recommendation: evaluateTank(tank), preview: previewWaterChange(tank, percentage) };
}
