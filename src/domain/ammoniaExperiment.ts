import { evaluateResearchBundle, type ResearchBundle } from './ammoniaResearchProvenance';
import type { ExperimentalPolicy } from './ammoniaSpeciation';

export const EXPERIMENT_REVISION='ammonia-reference-evaluation-v0.1.0';
type Reference = {
  id:string; tankId:string; unit:'mg NH3/L'; value:number;
  observedAt:string; availableAt:string; method:string; instrumentIdentity:string;
  rawRecordReference:string; verificationReference:string;
  independentOfModelInputs:boolean; confirmed:boolean; quality:'valid'|'degraded'|'unknown'|'invalid';
};
export type ComparisonCase = { id:string; inputs:ResearchBundle; evaluatedAt:string; reference:Reference };
export type Session = {
  id:string; mode:'synthetic_fixture'|'physical_reference_asserted';
  protocolReference:string; plannedAt:string; startAt:string; endAt:string;
  inputPolicy:ExperimentalPolicy; maxReferenceSkewMs:number;
  cases:readonly ComparisonCase[];
};
const nonempty=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const time=(x:unknown)=>{
  if(typeof x!=='string')return NaN;
  const t=Date.parse(x);
  return Number.isFinite(t)&&new Date(t).toISOString()===x?t:NaN;
};
type Accepted={id:string;kind:'paired';estimate:number;reference:number;error:number;absoluteError:number;referenceId:string;modelRevision:string;withinConditionalRange:boolean|null};
type Excluded={id:string;kind:'excluded';reason:string};
type Pair=Accepted|Excluded;
const excluded=(id:string,reason:string):Excluded=>({id,kind:'excluded',reason});

/** Offline retrospective calculation of a prospectively specified comparison.
 * No source reference is authenticated here. No forecasting or care thresholds.
 */
export function evaluateAmmoniaSession(session:Session){
  const reject=(reason:string)=>({kind:'unavailable' as const,revision:EXPERIMENT_REVISION,reason});
  if(!session||!nonempty(session.id)||!nonempty(session.protocolReference)||
    !['synthetic_fixture','physical_reference_asserted'].includes(session.mode)||!Array.isArray(session.cases)||
    !Number.isSafeInteger(session.maxReferenceSkewMs)||session.maxReferenceSkewMs<0)return reject('invalid_session');
  const planned=time(session.plannedAt),start=time(session.startAt),end=time(session.endAt);
  if(![planned,start,end].every(Number.isFinite)||planned>start||start>end)return reject('invalid_session_window');
  if(session.cases.some(c=>!c||!nonempty(c.id))||new Set(session.cases.map(c=>c.id)).size!==session.cases.length)return reject('duplicate_or_missing_case_id');
  const referenceIds=session.cases.map(c=>c.reference?.id).filter(nonempty);
  if(new Set(referenceIds).size!==referenceIds.length)return reject('duplicate_reference_id');
  const pairs:Pair[]=session.cases.map(c=>{
    const r=c.reference,at=time(c.evaluatedAt);
    if(!r||!nonempty(r.id)||!nonempty(r.tankId)||!nonempty(r.method)||!nonempty(r.instrumentIdentity)||
      !nonempty(r.rawRecordReference)||!nonempty(r.verificationReference)||r.independentOfModelInputs!==true||
      r.confirmed!==true||r.quality!=='valid'||r.unit!=='mg NH3/L'||!Number.isFinite(r.value)||r.value<0)return excluded(c.id,'unqualified_reference');
    const observed=time(r.observedAt),available=time(r.availableAt);
    if(![at,observed,available].every(Number.isFinite)||at<start||at>end||observed<start||observed>end||
      available<observed||available<=at||available>end)return excluded(c.id,'invalid_or_leaked_reference_time');
    if(Math.abs(observed-at)>session.maxReferenceSkewMs)return excluded(c.id,'reference_misaligned');
    const estimate=evaluateResearchBundle(c.inputs,session.inputPolicy,c.evaluatedAt);
    if(estimate.kind!=='research_estimate')return excluded(c.id,'input_'+estimate.reason);
    if(estimate.provenance.some(p=>time(p.recordedAt)>at||time(p.observedAt)<start||p.tankId!==r.tankId||
      p.id===r.id||p.rawRecordReference===r.rawRecordReference||
      p.instrument.identity===r.instrumentIdentity))return excluded(c.id,'nonindependent_or_outside_session_input');
    const value=estimate.nominal.unIonizedMgNH3PerL,error=value-r.value;
    if(!Number.isFinite(error)||!Number.isFinite(error*error))return excluded(c.id,'numeric_overflow');
    const range=estimate.sensitivity;
    return {id:c.id,kind:'paired',estimate:value,reference:r.value,error,absoluteError:Math.abs(error),
      referenceId:r.id,modelRevision:estimate.nominal.revision,
      withinConditionalRange:range?.kind==='range'?r.value>=range.unIonizedMgNH3PerL.lower&&r.value<=range.unIonizedMgNH3PerL.upper:null};
  });
  const valid=pairs.filter((p):p is Accepted=>p.kind==='paired'),n=valid.length;
  const mean=(values:number[])=>values.reduce((sum,v)=>sum+v/values.length,0);
  const withRange=valid.filter(p=>p.withinConditionalRange!==null);
  const metrics=n?{meanError:mean(valid.map(p=>p.error)),mae:mean(valid.map(p=>p.absoluteError)),
    rmse:Math.sqrt(mean(valid.map(p=>p.error*p.error))),rangeEvaluated:withRange.length,
    rangeIncluded:withRange.filter(p=>p.withinConditionalRange===true).length}:null;
  return {kind:'report' as const,revision:EXPERIMENT_REVISION,sessionId:session.id,mode:session.mode,
    protocolReference:session.protocolReference,plannedAt:session.plannedAt,startAt:session.startAt,endAt:session.endAt,
    inputPolicy:{...session.inputPolicy},maxReferenceSkewMs:session.maxReferenceSkewMs,
    submitted:pairs.length,paired:n,excluded:pairs.length-n,pairs,metrics,
    limitation:'Agreement with asserted independent, aligned reference values only. No authentication, prospective execution receipt, predictive skill, validated interval coverage, toxicity threshold or care advice.'};
}

export type StandardCheck={instrumentIdentity:string;method:string;standardReference:string;recordReference:string;unit:string;observedAt:string;expected:number;measured:number};
/** Difference in signed residuals against the same stated standard. No pass/fail threshold. */
export function calibrationResidualChange(before:StandardCheck,after:StandardCheck){
  const fields=['instrumentIdentity','method','standardReference','unit'] as const;
  if(!before||!after||fields.some(k=>!nonempty(before[k])||before[k]!==after[k])||
    !nonempty(before.recordReference)||!nonempty(after.recordReference)||before.recordReference===after.recordReference||
    ![before.expected,before.measured,after.expected,after.measured].every(Number.isFinite)||
    before.expected!==after.expected||!(time(after.observedAt)>time(before.observedAt)))return null;
  const first=before.measured-before.expected,last=after.measured-after.expected,change=last-first;
  if(![first,last,change].every(Number.isFinite))return null;
  return {beforeResidual:first,afterResidual:last,residualChange:change,unit:before.unit,
    before:{...before},after:{...after},limitation:'Change between two asserted check residuals; not a drift rate or calibration acceptance.'};
}
