import { estimateAmmoniaSpeciation, type AmmoniaInputs, type AmmoniaConvention, type ExperimentalPolicy } from './ammoniaSpeciation';
import { ammoniaSensitivity, type SensitivityBounds } from './ammoniaSensitivity';

/** Local research adapter, not the canonical Observation contract or an ingestion endpoint. */
export const PROVENANCE_REVISION = 'ammonia-research-provenance-v0.1.0';
type MethodEvidence = {
  kind: 'calibrated_instrument' | 'verified_test_kit';
  identity: string;
  method: string;
  procedureReference: string;
  verificationReference: string;
  verifiedAt: string;
  validUntil: string;
  result: 'pass' | 'fail' | 'unknown';
};
type Common = {
  id: string; tankId: string; sampleSource: 'tank' | 'tap';
  origin: 'physical_reference' | 'synthetic' | 'unknown';
  observedAt: string; recordedAt: string; rawRecordReference: string;
  value: number; confirmed: boolean; quality: 'valid' | 'degraded' | 'unknown' | 'invalid';
  instrument: MethodEvidence;
  bounds?: { lower: number; upper: number; basisReference: string; unit: string };
};
export type ResearchMeasurement = Common & (
  { parameter: 'total_ammonia'; unit: AmmoniaConvention } |
  { parameter: 'ph'; unit: 'pH' } |
  { parameter: 'temperature'; unit: '°C' }
);
export type ResearchBundle = { waterContext: 'freshwater' | 'other' | 'unknown'; measurements: readonly ResearchMeasurement[] };
const nonempty=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const time=(x:unknown)=>{
  if(typeof x!=='string')return NaN;
  const v=Date.parse(x);
  return Number.isFinite(v)&&new Date(v).toISOString()===x?v:NaN;
};
type Refusal = 'invalid_bundle'|'missing_or_duplicate_parameter'|'unqualified_provenance'|'invalid_verification_window'|'unsupported_unit'|'incompatible_evidence'|'model_rejected';
const refuse=(reason:Refusal,detail?:string)=>({kind:'unavailable' as const,revision:PROVENANCE_REVISION,reason,...(detail?{detail}:{})});
/**
 * Structural admission only. A supplied reference or pass assertion does not prove
 * instrument accuracy, authenticity, calibration, or aquatic suitability.
 * No network, storage, inferred conventions, automatic selection or care state.
 */
export function evaluateResearchBundle(bundle:ResearchBundle,policy:ExperimentalPolicy,evaluatedAt:string){
  const now=time(evaluatedAt);
  if(!bundle||!Array.isArray(bundle.measurements)||!Number.isFinite(now)||bundle.waterContext!=='freshwater')return refuse('invalid_bundle');
  const rows=bundle.measurements;
  if(rows.length!==3||rows.some(r=>!r||typeof r!=='object'))return refuse('missing_or_duplicate_parameter');
  const ammonia=rows.find(r=>r.parameter==='total_ammonia'),ph=rows.find(r=>r.parameter==='ph'),temperature=rows.find(r=>r.parameter==='temperature');
  if(!ammonia||!ph||!temperature)return refuse('missing_or_duplicate_parameter');
  if(rows.some(r=>!nonempty(r.id)||!nonempty(r.tankId)||!nonempty(r.rawRecordReference)||r.origin!=='physical_reference'||
      r.confirmed!==true||r.quality!=='valid'||!Number.isFinite(r.value)))return refuse('unqualified_provenance');
  if(new Set(rows.map(r=>r.id)).size!==3||rows.some(r=>r.tankId!==ammonia.tankId||r.sampleSource!=='tank'))return refuse('incompatible_evidence');
  if((ammonia.unit!=='mg/L as N (total ammonia)'&&ammonia.unit!=='mg/L as NH3 (total ammonia equivalent)')||ph.unit!=='pH'||temperature.unit!=='°C')return refuse('unsupported_unit');
  for(const r of rows){
    const m=r.instrument;
    if(!m||!['calibrated_instrument','verified_test_kit'].includes(m.kind)||m.result!=='pass'||
      ![m.identity,m.method,m.procedureReference,m.verificationReference].every(nonempty))return refuse('unqualified_provenance',r.parameter);
    const observed=time(r.observedAt),recorded=time(r.recordedAt),verified=time(m.verifiedAt),expires=time(m.validUntil);
    if(![observed,recorded,verified,expires].every(Number.isFinite)||verified>observed||expires<observed||recorded<observed||recorded>now)return refuse('invalid_verification_window',r.parameter);
  }
  const common=(r:ResearchMeasurement)=>({id:r.id,tankId:r.tankId,sampleSource:r.sampleSource,observedAt:r.observedAt,method:r.instrument.method,confirmed:r.confirmed,quality:r.quality,value:r.value});
  const input:AmmoniaInputs={waterContext:bundle.waterContext,ammonia:{...common(ammonia),convention:ammonia.unit},ph:{...common(ph),unit:ph.unit},temperature:{...common(temperature),unit:temperature.unit}};
  const nominal=estimateAmmoniaSpeciation(input,policy,evaluatedAt);
  if(nominal.kind!=='estimate')return refuse('model_rejected',nominal.reason);
  const copy=(r:ResearchMeasurement)=>({...r,instrument:{...r.instrument},...(r.bounds?{bounds:{...r.bounds}}:{})});
  const provenance=rows.map(copy);
  const ab=ammonia.bounds,pb=ph.bounds,tb=temperature.bounds;
  let sensitivity:ReturnType<typeof ammoniaSensitivity>|null=null;
  let boundsStatus:'missing_or_incompatible'|'evaluated'='missing_or_incompatible';
  if(ab&&pb&&tb&&rows.every(r=>r.bounds?.unit===r.unit&&nonempty(r.bounds?.basisReference))){
    const b:SensitivityBounds={ammonia:{lower:ab.lower,upper:ab.upper,convention:ammonia.unit},ph:{lower:pb.lower,upper:pb.upper,unit:ph.unit},
      temperature:{lower:tb.lower,upper:tb.upper,unit:temperature.unit},basis:[ab.basisReference,pb.basisReference,tb.basisReference].join(' | ')};
    sensitivity=ammoniaSensitivity(input,policy,evaluatedAt,b);
    boundsStatus='evaluated';
  }
  return {kind:'research_estimate' as const,revision:PROVENANCE_REVISION,nominal,provenance,boundsStatus,sensitivity,
    limitation:'Experimental structure only. External evidence references and verification assertions have not been independently authenticated. No scientific acceptance, biological risk classification or care recommendation.'};
}
