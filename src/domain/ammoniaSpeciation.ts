/** Experimental freshwater equilibrium estimate, not a toxicity classifier. */
export const AMMONIA_MODEL_REVISION = 'emerson-1975-freshwater-v0.1.0';
export type AmmoniaConvention = 'mg/L as N (total ammonia)' | 'mg/L as NH3 (total ammonia equivalent)';
type Evidence = {
  id: string;
  tankId: string;
  sampleSource: 'tank' | 'tap';
  observedAt: string;
  method: string;
  confirmed: boolean;
  quality: 'valid' | 'degraded' | 'unknown' | 'invalid';
  value: number;
};
export type AmmoniaInputs = {
  waterContext: 'freshwater' | 'other' | 'unknown';
  ammonia: Evidence & { convention: AmmoniaConvention };
  ph: Evidence & { unit: 'pH' };
  temperature: Evidence & { unit: '°C' };
};
export type ExperimentalPolicy = {
  /** Caller-selected research protocol, never an approved care rule. */
  maxAgeMs: number;
  maxSkewMs: number;
};
type Rejection = 'missing_or_invalid_input' | 'unsupported_water_context' | 'unsupported_unit_or_convention' | 'unconfirmed_or_low_quality' | 'sample_mismatch' | 'outside_reference_domain' | 'invalid_time' | 'stale_evidence' | 'misaligned_evidence' | 'invalid_policy';
type Estimate = { kind: 'estimate'; revision: typeof AMMONIA_MODEL_REVISION; experimental: true;
  inputs: AmmoniaInputs; policy: ExperimentalPolicy; evaluatedAt: string;
  ageMs: number; skewMs: number; pKa: number; fraction: number;
  totalAmmoniaMgNPerL: number; unIonizedMgNPerL: number; unIonizedMgNH3PerL: number;
  limitation: string };
export type AmmoniaResult = Estimate | { kind: 'unavailable'; revision: typeof AMMONIA_MODEL_REVISION; reason: Rejection };
const fail = (reason: Rejection): AmmoniaResult => ({ kind: 'unavailable', revision: AMMONIA_MODEL_REVISION, reason });
const NH3_TO_N = 17.031 / 14.007;
const validTime = (s: string) => {
  if (typeof s !== 'string') return NaN;
  const t = Date.parse(s);
  return Number.isFinite(t) && new Date(t).toISOString() === s ? t : NaN;
};
const nonempty = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0;

/** All three records must be explicit, confirmed, compatible observations.
 * No reading selection, automatic convention inference, or reuse of a legacy tank reading.
 * Caller provides an explicit evaluation clock and research alignment policy.
 */
export function estimateAmmoniaSpeciation(input: AmmoniaInputs, policy: ExperimentalPolicy, evaluatedAt: string): AmmoniaResult {
  if (!policy || !Number.isSafeInteger(policy.maxAgeMs) || policy.maxAgeMs <= 0 ||
      !Number.isSafeInteger(policy.maxSkewMs) || policy.maxSkewMs < 0 || policy.maxSkewMs > policy.maxAgeMs) return fail('invalid_policy');
  if (!input || !input.ammonia || !input.ph || !input.temperature) return fail('missing_or_invalid_input');
  if (input.waterContext !== 'freshwater') return fail('unsupported_water_context');
  const { ammonia, ph, temperature } = input;
  const records = [ammonia, ph, temperature];
  if (records.some(r => !nonempty(r.id) || !nonempty(r.tankId) || !nonempty(r.method) ||
    !Number.isFinite(r.value)) || ammonia.value < 0 || new Set(records.map(r => r.id)).size !== 3) return fail('missing_or_invalid_input');
  if ((ammonia.convention !== 'mg/L as N (total ammonia)' && ammonia.convention !== 'mg/L as NH3 (total ammonia equivalent)') ||
    ph.unit !== 'pH' || temperature.unit !== '°C') return fail('unsupported_unit_or_convention');
  if (records.some(r => r.confirmed !== true || r.quality !== 'valid')) return fail('unconfirmed_or_low_quality');
  if (records.some(r => r.sampleSource !== 'tank' || r.tankId !== ammonia.tankId)) return fail('sample_mismatch');
  // Restrict to the published EPA reference table range; not an aquarium safety band.
  if (ph.value < 5 || ph.value > 12 || temperature.value < 0 || temperature.value > 40) return fail('outside_reference_domain');
  const now = validTime(evaluatedAt);
  const times = records.map(r => validTime(r.observedAt));
  if (!Number.isFinite(now) || times.some(t => !Number.isFinite(t) || t > now)) return fail('invalid_time');
  const ageMs = now - Math.min(...times);
  const skewMs = Math.max(...times) - Math.min(...times);
  if (ageMs > policy.maxAgeMs) return fail('stale_evidence');
  if (skewMs > policy.maxSkewMs) return fail('misaligned_evidence');
  const pKa = 0.09018 + 2729.92 / (273.2 + temperature.value);
  const fraction = 1 / (1 + 10 ** (pKa - ph.value));
  const totalAmmoniaMgNPerL = ammonia.convention === 'mg/L as N (total ammonia)' ? ammonia.value : ammonia.value / NH3_TO_N;
  const unIonizedMgNPerL = totalAmmoniaMgNPerL * fraction;
  const unIonizedMgNH3PerL = unIonizedMgNPerL * NH3_TO_N;
  if (![totalAmmoniaMgNPerL, unIonizedMgNPerL, unIonizedMgNH3PerL].every(Number.isFinite)) return fail('missing_or_invalid_input');
  return { kind: 'estimate', revision: AMMONIA_MODEL_REVISION, experimental: true,
    inputs: {waterContext:input.waterContext, ammonia:{...ammonia}, ph:{...ph}, temperature:{...temperature}},
    policy: {...policy}, evaluatedAt, ageMs, skewMs, pKa, fraction,
    totalAmmoniaMgNPerL, unIonizedMgNPerL, unIonizedMgNH3PerL,
    limitation: 'Freshwater equilibrium estimate only. No validated uncertainty interval, species safety threshold, exposure history, treatment, or prediction of present or future tank ammonia. Ionic strength may affect the estimate.' };
}
