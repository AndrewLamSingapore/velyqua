import { estimateAmmoniaSpeciation, type AmmoniaConvention, type AmmoniaInputs } from '../domain/ammoniaSpeciation';

export const demoDefaults = { ph: 8, temperature: 26, total: 1, convention: 'mg/L as N (total ammonia)' as AmmoniaConvention, evidence: 'aligned' as const };
export type DemoInput = { ph: number; temperature: number; total: number; convention: AmmoniaConvention; evidence: 'aligned' | 'unavailable' | 'misaligned' | 'unknown_convention' };
const evaluatedAt = '2026-12-02T01:00:00.000Z';
const policy = { maxAgeMs: 3600000, maxSkewMs: 300000 }; // demonstration only, not a care policy
/** Pure synthetic fixture. No tank argument, storage, network, or decision engine call. */
export function ammoniaDemo(input: DemoInput) {
  const observation = { tankId: 'fictional-research-tank', sampleSource: 'tank' as const, observedAt: evaluatedAt,
    method: 'Illustrative synthetic scenario', confirmed: true, quality: 'valid' as const };
  const data: AmmoniaInputs = {
    waterContext: 'freshwater',
    ammonia: { ...observation, id: 'demo-ammonia', value: input.total, convention: input.evidence === 'unknown_convention' ? 'unknown' as AmmoniaConvention : input.convention },
    ph: { ...observation, id: 'demo-ph', value: input.ph, unit: 'pH' },
    temperature: { ...observation, id: 'demo-temperature', value: input.temperature, unit: '°C',
      quality: input.evidence === 'unavailable' ? 'unknown' : 'valid',
      observedAt: input.evidence === 'misaligned' ? '2026-12-02T00:50:00.000Z' : evaluatedAt }
  };
  return estimateAmmoniaSpeciation(data, policy, evaluatedAt);
}
