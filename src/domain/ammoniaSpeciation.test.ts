import { describe, it, expect } from 'vitest';
import { estimateAmmoniaSpeciation, AMMONIA_MODEL_REVISION, type AmmoniaInputs } from './ammoniaSpeciation';
const now = '2026-12-02T01:00:00.000Z';
const policy = { maxAgeMs: 3600000, maxSkewMs: 300000 }; // synthetic research fixture only
const reading = { tankId:'synthetic-tank', sampleSource:'tank' as const, observedAt:now, method:'synthetic reference', confirmed:true, quality:'valid' as const };
const input: AmmoniaInputs = { waterContext:'freshwater',
  ammonia:{...reading,id:'a',value:1,convention:'mg/L as N (total ammonia)'},
  ph:{...reading,id:'p',value:8,unit:'pH'},
  temperature:{...reading,id:'t',value:26,unit:'°C'} };
const estimate = (i:AmmoniaInputs = input) => {
  const r=estimateAmmoniaSpeciation(i,policy,now);
  if(r.kind!=='estimate') throw Error(r.reason);
  return r;
};
describe('experimental ammonia equilibrium',()=>{
  // UF/IFAS FA031 Table 1 (rounded reference factors; Emerson et al.).
  it.each([[7,20,.0039],[8,26,.0574],[8.8,24,.2500],[9,30,.4453]])('matches published rounded factor pH %s, C %s', (p,t,expected)=>{
    const r=estimate({...input,ph:{...input.ph,value:p},temperature:{...input.temperature,value:t}});
    expect(Math.abs(r.fraction-expected)).toBeLessThan(.001);
  });
  it('distinguishes nitrogen mass from NH3 mass and preserves original values',()=>{
    const r=estimate();
    const equivalent=estimate({...input,ammonia:{...input.ammonia,value:17.031/14.007,convention:'mg/L as NH3 (total ammonia equivalent)'}});
    expect(equivalent.unIonizedMgNPerL).toBeCloseTo(r.unIonizedMgNPerL,12);
    expect(r.unIonizedMgNH3PerL/r.unIonizedMgNPerL).toBeCloseTo(17.031/14.007,12);
    expect(r.revision).toBe(AMMONIA_MODEL_REVISION);
    expect(r.experimental).toBe(true);
    expect(r.inputs.ammonia).toEqual(input.ammonia);
    expect(r.inputs.ammonia).not.toBe(input.ammonia);
    expect(estimate({...input,ammonia:{...input.ammonia,value:0}}).unIonizedMgNH3PerL).toBe(0);
  });
  it('increases equilibrium fraction with pH and temperature at fixed total ammonia',()=>{
    expect(estimate({...input,ph:{...input.ph,value:9}}).fraction).toBeGreaterThan(estimate().fraction);
    expect(estimate({...input,temperature:{...input.temperature,value:30}}).fraction).toBeGreaterThan(estimate().fraction);
  });
  it('refuses ambiguous conventions, wrong units, invalid values and unsupported water',()=>{
    expect(estimateAmmoniaSpeciation({...input,ammonia:{...input.ammonia,convention:'mg/L' as never}},policy,now)).toMatchObject({kind:'unavailable',reason:'unsupported_unit_or_convention'});
    expect(estimateAmmoniaSpeciation({...input,ph:{...input.ph,unit:'mg/L' as never}},policy,now)).toMatchObject({kind:'unavailable',reason:'unsupported_unit_or_convention'});
    for(const value of [-1,NaN,Infinity]) expect(estimateAmmoniaSpeciation({...input,ammonia:{...input.ammonia,value}},policy,now).kind).toBe('unavailable');
    for(const value of [-1,41]) expect(estimateAmmoniaSpeciation({...input,temperature:{...input.temperature,value}},policy,now)).toMatchObject({reason:'outside_reference_domain'});
    expect(estimateAmmoniaSpeciation({...input,waterContext:'unknown'},policy,now)).toMatchObject({reason:'unsupported_water_context'});
  });
  it('fails closed on unconfirmed, low-quality or mismatched evidence',()=>{
    expect(estimateAmmoniaSpeciation({...input,ph:{...input.ph,confirmed:false}},policy,now)).toMatchObject({reason:'unconfirmed_or_low_quality'});
    expect(estimateAmmoniaSpeciation({...input,temperature:{...input.temperature,quality:'unknown'}},policy,now)).toMatchObject({reason:'unconfirmed_or_low_quality'});
    expect(estimateAmmoniaSpeciation({...input,ammonia:{...input.ammonia,sampleSource:'tap'}},policy,now)).toMatchObject({reason:'sample_mismatch'});
    expect(estimateAmmoniaSpeciation({...input,ph:{...input.ph,tankId:'other'}},policy,now)).toMatchObject({reason:'sample_mismatch'});
  });
  it('rejects stale, future, malformed and misaligned times; accepts exact boundary',()=>{
    const withTime=(observedAt:string)=>({...input,ph:{...input.ph,observedAt}});
    expect(estimateAmmoniaSpeciation(withTime('2026-12-01T23:59:59.999Z'),policy,now)).toMatchObject({reason:'stale_evidence'});
    expect(estimateAmmoniaSpeciation(withTime('2026-12-02T01:00:00.001Z'),policy,now)).toMatchObject({reason:'invalid_time'});
    expect(estimateAmmoniaSpeciation(withTime('2026-02-30T01:00:00.000Z'),policy,now)).toMatchObject({reason:'invalid_time'});
    expect(estimateAmmoniaSpeciation(withTime('2026-12-02T00:54:59.999Z'),policy,now)).toMatchObject({reason:'misaligned_evidence'});
    expect(estimate(withTime('2026-12-02T00:55:00.000Z')).skewMs).toBe(300000);
    expect(estimateAmmoniaSpeciation(input,{maxAgeMs:NaN,maxSkewMs:0},now)).toMatchObject({reason:'invalid_policy'});
  });
});
