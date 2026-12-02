import { expect,it } from 'vitest';
import { ammoniaSensitivity,type SensitivityBounds } from './ammoniaSensitivity';
import { estimateAmmoniaSpeciation,type AmmoniaInputs } from './ammoniaSpeciation';
const clock='2026-12-02T01:00:00.000Z',policy={maxAgeMs:3600000,maxSkewMs:300000};
const base={tankId:'fictional',sampleSource:'tank' as const,observedAt:clock,method:'synthetic',confirmed:true,quality:'valid' as const};
const input:AmmoniaInputs={waterContext:'freshwater',ammonia:{...base,id:'a',value:1,convention:'mg/L as N (total ammonia)'},ph:{...base,id:'p',value:8,unit:'pH'},temperature:{...base,id:'t',value:26,unit:'°C'}};
const bounds:SensitivityBounds={ammonia:{lower:.9,upper:1.1,convention:input.ammonia.convention},ph:{lower:7.9,upper:8.1,unit:'pH'},temperature:{lower:25,upper:27,unit:'°C'},basis:'fictional bounds'};
const calculate=(b:SensitivityBounds|undefined=bounds,i:AmmoniaInputs=input)=>ammoniaSensitivity(i,policy,clock,b);
it('contains the nominal estimate and every corner of the specified box',()=>{
 const r=calculate();if(r.kind!=='range')throw Error(r.reason);
 for(const a of [.9,1,1.1])for(const p of [7.9,8,8.1])for(const t of [25,26,27]){
 const e=estimateAmmoniaSpeciation({...input,ammonia:{...input.ammonia,value:a},ph:{...input.ph,value:p},temperature:{...input.temperature,value:t}},policy,clock);
 if(e.kind!=='estimate')throw Error(e.reason);
 expect(e.unIonizedMgNH3PerL).toBeGreaterThanOrEqual(r.unIonizedMgNH3PerL.lower);
 expect(e.unIonizedMgNH3PerL).toBeLessThanOrEqual(r.unIonizedMgNH3PerL.upper);
 }
 expect(r.nominal.unIonizedMgNH3PerL).toBeGreaterThan(r.unIonizedMgNH3PerL.lower);
 expect(r.nominal.unIonizedMgNH3PerL).toBeLessThan(r.unIonizedMgNH3PerL.upper);
 expect(r.bounds.ammonia).not.toBe(bounds.ammonia);
});
it('collapses exact bounds to nominal and handles zero concentration',()=>{
 const z={...input,ammonia:{...input.ammonia,value:0}};
 const exact={...bounds,ammonia:{...bounds.ammonia,lower:0,upper:0},ph:{...bounds.ph,lower:8,upper:8},temperature:{...bounds.temperature,lower:26,upper:26}};
 const r=calculate(exact,z);if(r.kind!=='range')throw Error(r.reason);
 expect(r.fraction.lower).toBe(r.fraction.upper);
 expect(r.unIonizedMgNH3PerL).toEqual({lower:0,upper:0});
});
it('rejects unspecified, nonfinite, reversed, noncovering and incompatible bounds',()=>{
 expect(ammoniaSensitivity(input,policy,clock,undefined)).toMatchObject({reason:'invalid_bounds'});
 for(const b of [{...bounds,ph:{...bounds.ph,lower:NaN}},{...bounds,ph:{...bounds.ph,lower:9}},{...bounds,basis:''},{...bounds,ammonia:{...bounds.ammonia,convention:'mg/L as NH3 (total ammonia equivalent)' as const}}])
 expect(calculate(b)).toMatchObject({kind:'unavailable',reason:'invalid_bounds'});
 expect(calculate({...bounds,ph:{...bounds.ph,lower:4}})).toMatchObject({reason:'bounds_outside_model'});
 expect(calculate({...bounds,ammonia:{...bounds.ammonia,lower:-.1}})).toMatchObject({reason:'bounds_outside_model'});
});
it('does not publish a range for rejected observations',()=>{
 expect(calculate(bounds,{...input,ph:{...input.ph,quality:'unknown'}})).toMatchObject({reason:'nominal_unavailable',detail:'unconfirmed_or_low_quality'});
 expect(calculate(bounds,{...input,ammonia:{...input.ammonia,observedAt:'2026-12-01T23:00:00.000Z'}})).toMatchObject({reason:'nominal_unavailable',detail:'stale_evidence'});
});
it('preserves mass convention equivalence for the entire range',()=>{
 const ratio=17.031/14.007,convention='mg/L as NH3 (total ammonia equivalent)' as const;
 const a=calculate(),b=calculate({...bounds,ammonia:{lower:.9*ratio,upper:1.1*ratio,convention}},{...input,ammonia:{...input.ammonia,value:ratio,convention}});
 if(a.kind!=='range'||b.kind!=='range')throw Error('unavailable');
 expect(b.unIonizedMgNH3PerL.lower).toBeCloseTo(a.unIonizedMgNH3PerL.lower,12);
 expect(b.unIonizedMgNH3PerL.upper).toBeCloseTo(a.unIonizedMgNH3PerL.upper,12);
});
