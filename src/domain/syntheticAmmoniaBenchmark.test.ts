import { describe, expect, it } from 'vitest';
import { AMMONIA_DEVELOPMENT_SEED, AMMONIA_EVALUATION_SEED, runSyntheticAmmoniaBenchmark } from './syntheticAmmoniaBenchmark';

describe('MVE-002 synthetic ammonia information value',()=>{
  it('compares all four arms on matched available points and reports abstention',()=>{
    const r=runSyntheticAmmoniaBenchmark(AMMONIA_EVALUATION_SEED);
    expect(r.opportunities).toBe(720);
    expect(r.paired).toBeGreaterThan(0);
    expect(r.paired).toBeLessThan(720);
    expect(r.staleAbstentions).toBeGreaterThan(0);
    expect(r.missingSensorAbstentions).toBeGreaterThan(0);
    for(const a of Object.values(r.arms)){
      expect(a.available+a.unavailable).toBe(r.opportunities);
      expect(a.pairedCount).toBe(r.paired);
      expect(a.pairedMeanAbsoluteErrorMgNH3L).not.toBeNull();
    }
    expect(r.arms.both.available).toBeLessThan(r.arms.periodic.available);
    expect(r.mode).toBe('synthetic_fixture');
    console.log('MVE002_AMMONIA_HELD_OUT',JSON.stringify(r));
  });
  it('is deterministic, distinct across seeds and rejects invalid inputs',()=>{
    const a=runSyntheticAmmoniaBenchmark(AMMONIA_EVALUATION_SEED);
    expect(a).toEqual(runSyntheticAmmoniaBenchmark(AMMONIA_EVALUATION_SEED));
    expect(a.arms).not.toEqual(runSyntheticAmmoniaBenchmark(AMMONIA_DEVELOPMENT_SEED).arms);
    expect(()=>runSyntheticAmmoniaBenchmark(-1)).toThrow();
    expect(()=>runSyntheticAmmoniaBenchmark(1,0)).toThrow();
  });
});
