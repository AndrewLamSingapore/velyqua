import { estimateAmmoniaSpeciation, AMMONIA_MODEL_REVISION, type AmmoniaInputs, type ExperimentalPolicy, type AmmoniaConvention } from './ammoniaSpeciation';

export const SENSITIVITY_REVISION = 'freshwater-interval-sensitivity-v0.1.0';
export type Interval = { lower: number; upper: number };
export type SensitivityBounds = {
  ammonia: Interval & { convention: AmmoniaConvention };
  ph: Interval & { unit: 'pH' };
  temperature: Interval & { unit: '°C' };
  /** Source of the assumed bounds, not proof of accuracy. */
  basis: string;
};
type SpeciationEstimate = Extract<ReturnType<typeof estimateAmmoniaSpeciation>, {kind:'estimate'}>;
type Result = { kind:'range'; revision:typeof SENSITIVITY_REVISION; modelRevision:typeof AMMONIA_MODEL_REVISION;
  nominal: SpeciationEstimate; bounds: SensitivityBounds;
  fraction: Interval; unIonizedMgNPerL: Interval; unIonizedMgNH3PerL: Interval; limitation:string } |
  { kind:'unavailable'; revision:typeof SENSITIVITY_REVISION; reason:'nominal_unavailable'|'invalid_bounds'|'bounds_outside_model'; detail?:string };
const fail=(reason:Extract<Result,{kind:'unavailable'}>['reason'],detail?:string):Result=>({kind:'unavailable',revision:SENSITIVITY_REVISION,reason,...(detail?{detail}:{})});
const contains=(b:Interval|undefined,v:number)=>!!b&&Number.isFinite(b.lower)&&Number.isFinite(b.upper)&&b.lower<=v&&v<=b.upper;
const range=(lower:number,upper:number):Interval=>({lower,upper});

/** Exact extrema of the implemented equilibrium expression over a rectangular
 * nonnegative input domain, because it is nondecreasing in TAN, pH and Celsius.
 * This is conditional sensitivity, not a probabilistic confidence interval.
 */
export function ammoniaSensitivity(input:AmmoniaInputs, policy:ExperimentalPolicy, evaluatedAt:string, bounds:SensitivityBounds|undefined):Result {
  const nominal=estimateAmmoniaSpeciation(input,policy,evaluatedAt);
  if(nominal.kind!=='estimate')return fail('nominal_unavailable',nominal.reason);
  if(!bounds||typeof bounds.basis!=='string'||!bounds.basis.trim()||
    !contains(bounds.ammonia,input.ammonia.value)||!contains(bounds.ph,input.ph.value)||!contains(bounds.temperature,input.temperature.value)||
    bounds.ammonia.convention!==input.ammonia.convention||bounds.ph.unit!=='pH'||bounds.temperature.unit!=='°C')return fail('invalid_bounds');
  if(bounds.ammonia.lower<0||bounds.ph.lower<5||bounds.ph.upper>12||bounds.temperature.lower<0||bounds.temperature.upper>40)return fail('bounds_outside_model');
  const corner=(side:keyof Interval)=>estimateAmmoniaSpeciation({...input,
    ammonia:{...input.ammonia,value:bounds.ammonia[side]},
    ph:{...input.ph,value:bounds.ph[side]},temperature:{...input.temperature,value:bounds.temperature[side]}},policy,evaluatedAt);
  const low=corner('lower'),high=corner('upper');
  if(low.kind!=='estimate'||high.kind!=='estimate')return fail('bounds_outside_model');
  return {kind:'range',revision:SENSITIVITY_REVISION,modelRevision:AMMONIA_MODEL_REVISION,nominal,
    bounds:{ammonia:{...bounds.ammonia},ph:{...bounds.ph},temperature:{...bounds.temperature},basis:bounds.basis},
    fraction:range(low.fraction,high.fraction),unIonizedMgNPerL:range(low.unIonizedMgNPerL,high.unIonizedMgNPerL),
    unIonizedMgNH3PerL:range(low.unIonizedMgNH3PerL,high.unIonizedMgNH3PerL),
    limitation:'Conditional mathematical range for supplied input bounds only. No probability, confidence level, calibration assurance, model-discrepancy coverage, toxicity classification or care recommendation.'};
}
