import { expect, it } from 'vitest';
import { ammoniaDemo, demoDefaults } from './ammoniaDemo';
it('uses only explicit fictional records and the actual model',()=>{
 const result=ammoniaDemo(demoDefaults);
 expect(result.kind).toBe('estimate');
 if(result.kind!=='estimate') throw Error(result.reason);
 expect(result.inputs.ammonia.tankId).toBe('fictional-research-tank');
 expect(result.fraction*100).toBeCloseTo(5.74,1);
 expect(result.inputs.ammonia.method).toContain('synthetic');
});
it('removes numeric results when synthetic evidence cannot support an estimate',()=>{
 for(const evidence of ['unavailable','misaligned','unknown_convention'] as const){
   const result=ammoniaDemo({...demoDefaults,evidence});
   expect(result.kind).toBe('unavailable');
   expect(result).not.toHaveProperty('fraction');
 }
});
it('changes only the hypothetical calculation when inputs change',()=>{
 const a=ammoniaDemo(demoDefaults),b=ammoniaDemo({...demoDefaults,ph:9});
 if(a.kind!=='estimate'||b.kind!=='estimate')throw Error('unexpected unavailable');
 expect(b.fraction).toBeGreaterThan(a.fraction);
 expect(demoDefaults.ph).toBe(8);
});
