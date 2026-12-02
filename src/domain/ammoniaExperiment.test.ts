import { expect,it } from 'vitest';
import { evaluateAmmoniaSession,calibrationResidualChange,type Session,type ComparisonCase } from './ammoniaExperiment';
import type { ResearchMeasurement } from './ammoniaResearchProvenance';
const at='2026-12-02T01:00:00.000Z';
const common={tankId:'fixture',sampleSource:'tank' as const,origin:'physical_reference' as const,observedAt:at,recordedAt:at,confirmed:true,quality:'valid' as const,rawRecordReference:'fixture-input',
 instrument:{kind:'calibrated_instrument' as const,identity:'fixture-meter',method:'fixture-method',procedureReference:'fixture-procedure',verificationReference:'fixture-verification',verifiedAt:'2026-12-01T01:00:00.000Z',validUntil:'2026-12-03T01:00:00.000Z',result:'pass' as const}};
const measurements:ResearchMeasurement[]=[{...common,id:'a',parameter:'total_ammonia',unit:'mg/L as N (total ammonia)',value:1},{...common,id:'p',parameter:'ph',unit:'pH',value:8},{...common,id:'t',parameter:'temperature',unit:'°C',value:26}];
const pair:ComparisonCase={id:'case-1',inputs:{waterContext:'freshwater',measurements},evaluatedAt:at,reference:{id:'ref-1',tankId:'fixture',unit:'mg NH3/L',value:.07,observedAt:at,availableAt:'2026-12-02T01:10:00.000Z',method:'fictional independent method',instrumentIdentity:'fictional-independent-meter',rawRecordReference:'fixture-ref',verificationReference:'fixture-check',independentOfModelInputs:true,confirmed:true,quality:'valid'}};
const session:Session={id:'fixture-session',mode:'synthetic_fixture',protocolReference:'fictional protocol',plannedAt:'2026-12-01T00:00:00.000Z',startAt:'2026-12-02T00:50:00.000Z',endAt:'2026-12-02T02:00:00.000Z',inputPolicy:{maxAgeMs:3600000,maxSkewMs:300000},maxReferenceSkewMs:300000,cases:[pair]};
it('computes agreement and counts all submitted cases without fabricating coverage',()=>{
 const bad={...pair,id:'case-2',reference:{...pair.reference,id:'ref-2',independentOfModelInputs:false}};
 const r=evaluateAmmoniaSession({...session,cases:[pair,bad]});if(r.kind!=='report')throw Error(r.reason);
 expect(r.mode).toBe('synthetic_fixture');expect(r.submitted).toBe(2);expect(r.paired).toBe(1);expect(r.excluded).toBe(1);
 expect(r.metrics?.mae).toBeCloseTo(Math.abs(.06996985313018474-.07),10);
 expect(r.metrics?.rmse).toBeCloseTo(r.metrics?.mae??-1,12);
 expect(r.metrics?.rangeEvaluated).toBe(0);expect(r.pairs[1]).toMatchObject({reason:'unqualified_reference'});
});
it('rejects reference leakage, time mismatch and shared measurement evidence',()=>{
 for(const reference of [{...pair.reference,availableAt:at},{...pair.reference,observedAt:'2026-12-02T01:08:00.000Z'},{...pair.reference,rawRecordReference:common.rawRecordReference},{...pair.reference,instrumentIdentity:common.instrument.identity}]){
 const r=evaluateAmmoniaSession({...session,cases:[{...pair,reference}]});if(r.kind!=='report')throw Error(r.reason);
 expect(r.paired).toBe(0);expect(r.metrics).toBeNull();
 }
});
it('rejects duplicate cases and reused reference IDs, and refuses invalid session planning times',()=>{
 expect(evaluateAmmoniaSession({...session,cases:[pair,pair]})).toMatchObject({reason:'duplicate_or_missing_case_id'});
 expect(evaluateAmmoniaSession({...session,cases:[pair,{...pair,id:'other'}]})).toMatchObject({reason:'duplicate_reference_id'});
 expect(evaluateAmmoniaSession({...session,plannedAt:session.endAt})).toMatchObject({reason:'invalid_session_window'});
});
it('reports no metrics when no pairs exist',()=>{
 const r=evaluateAmmoniaSession({...session,cases:[]});if(r.kind!=='report')throw Error(r.reason);expect(r.metrics).toBeNull();expect(r.paired).toBe(0);
});
it('compares signed residuals only for the same standard and instrument',()=>{
 const before={instrumentIdentity:'fictional-meter',method:'fixture',standardReference:'fictional-standard',recordReference:'check-1',unit:'pH',observedAt:at,expected:7,measured:7.1};
 const after={...before,recordReference:'check-2',observedAt:session.endAt,measured:7.3};
 expect(calibrationResidualChange(before,after)?.residualChange).toBeCloseTo(.2,10);
 expect(calibrationResidualChange(before,{...after,standardReference:'different'})).toBeNull();
 expect(calibrationResidualChange(before,{...after,observedAt:at})).toBeNull();
});
