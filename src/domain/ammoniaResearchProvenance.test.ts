import { expect,it } from 'vitest';
import { evaluateResearchBundle,type ResearchBundle,type ResearchMeasurement } from './ammoniaResearchProvenance';
const clock='2026-12-02T01:00:00.000Z',policy={maxAgeMs:3600000,maxSkewMs:300000};
// All fixture identifiers, assertions and references are fictional; no physical measurement claimed.
const common={tankId:'fixture-tank',sampleSource:'tank' as const,origin:'physical_reference' as const,observedAt:clock,recordedAt:clock,rawRecordReference:'fixture-record',confirmed:true,quality:'valid' as const,
 instrument:{kind:'calibrated_instrument' as const,identity:'fixture-device',method:'fixture-method',procedureReference:'fixture-procedure',verificationReference:'fixture-check',verifiedAt:'2026-12-01T01:00:00.000Z',validUntil:'2026-12-03T01:00:00.000Z',result:'pass' as const}};
const measurements:ResearchMeasurement[]=[
 {...common,id:'a',parameter:'total_ammonia',unit:'mg/L as N (total ammonia)',value:1,bounds:{lower:.9,upper:1.1,basisReference:'fixture-a',unit:'mg/L as N (total ammonia)'}},
 {...common,id:'p',parameter:'ph',unit:'pH',value:8,bounds:{lower:7.9,upper:8.1,basisReference:'fixture-p',unit:'pH'}},
 {...common,id:'t',parameter:'temperature',unit:'°C',value:26,bounds:{lower:25,upper:27,basisReference:'fixture-t',unit:'°C'}}
];
const bundle:ResearchBundle={waterContext:'freshwater',measurements};
const evaluate=(b:ResearchBundle=bundle)=>evaluateResearchBundle(b,policy,clock);
const replace=(patch:Partial<ResearchMeasurement>)=>({...bundle,measurements:[{...measurements[0]!,...patch} as ResearchMeasurement,...measurements.slice(1)]});
it('admits complete asserted provenance without claiming authentication and snapshots references',()=>{
 const r=evaluate();if(r.kind!=='research_estimate')throw Error(r.reason);
 expect(r.nominal.unIonizedMgNH3PerL).toBeCloseTo(.06997,5);
 expect(r.sensitivity?.kind).toBe('range');
 expect(r.provenance[0]?.instrument).not.toBe(common.instrument);
 expect(r.limitation).toContain('not been independently authenticated');
});
it('rejects legacy, synthetic, unknown or incomplete evidence',()=>{
 expect(evaluate(replace({origin:'synthetic'}))).toMatchObject({reason:'unqualified_provenance'});
 expect(evaluate(replace({rawRecordReference:''}))).toMatchObject({reason:'unqualified_provenance'});
 expect(evaluate(replace({instrument:{...common.instrument,verificationReference:''}}))).toMatchObject({reason:'unqualified_provenance'});
 expect(evaluate(replace({instrument:{...common.instrument,result:'fail'}}))).toMatchObject({reason:'unqualified_provenance'});
 expect(evaluate(replace({quality:'unknown'}))).toMatchObject({reason:'unqualified_provenance'});
});
it('requires one of each parameter and consistent sample identity and units',()=>{
 expect(evaluate({...bundle,measurements:measurements.slice(1)})).toMatchObject({reason:'missing_or_duplicate_parameter'});
 expect(evaluate({...bundle,measurements:[measurements[0]!,measurements[0]!,measurements[2]!]})).toMatchObject({reason:'missing_or_duplicate_parameter'});
 expect(evaluate(replace({id:'p'}))).toMatchObject({reason:'incompatible_evidence'});
 expect(evaluate(replace({sampleSource:'tap'}))).toMatchObject({reason:'incompatible_evidence'});
 expect(evaluate(replace({tankId:'other'}))).toMatchObject({reason:'incompatible_evidence'});
 expect(evaluate(replace({unit:'mg/L' as never}))).toMatchObject({reason:'unsupported_unit'});
});
it('rejects expired checks, future checks and impossible recording dates',()=>{
 expect(evaluate(replace({instrument:{...common.instrument,validUntil:'2026-12-02T00:59:59.000Z'}}))).toMatchObject({reason:'invalid_verification_window'});
 expect(evaluate(replace({instrument:{...common.instrument,verifiedAt:'2026-12-02T01:01:00.000Z'}}))).toMatchObject({reason:'invalid_verification_window'});
 expect(evaluate(replace({recordedAt:'2026-12-02T01:01:00.000Z'}))).toMatchObject({reason:'invalid_verification_window'});
 expect(evaluate(replace({observedAt:'invalid'}))).toMatchObject({reason:'invalid_verification_window'});
});
it('keeps nominal and bounds separate; never invents an accuracy interval',()=>{
 const r=evaluate(replace({bounds:undefined}));if(r.kind!=='research_estimate')throw Error(r.reason);
 expect(r.sensitivity).toBeNull();expect(r.boundsStatus).toBe('missing_or_incompatible');
 const bad=evaluate(replace({bounds:{lower:2,upper:3,basisReference:'fixture',unit:measurements[0]!.unit}}));
 if(bad.kind!=='research_estimate')throw Error(bad.reason);
 expect(bad.sensitivity).toMatchObject({kind:'unavailable',reason:'invalid_bounds'});
});
