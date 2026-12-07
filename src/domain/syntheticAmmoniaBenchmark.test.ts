import { describe, expect, it } from 'vitest';
import { AMMONIA_DEVELOPMENT_SEED, AMMONIA_EVALUATION_SEED, ADAPTIVE_EVALUATION_SEED, BOUNDED_EVALUATION_SEEDS, runSyntheticAmmoniaBenchmark } from './syntheticAmmoniaBenchmark';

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
    console.log('MVE002_AMMONIA_HELD_OUT',JSON.stringify({...r,pointErrors:undefined,sampleHours:undefined}));
  });
  it('is deterministic, distinct across seeds and rejects invalid inputs',()=>{
    const a=runSyntheticAmmoniaBenchmark(AMMONIA_EVALUATION_SEED);
    expect(a).toEqual(runSyntheticAmmoniaBenchmark(AMMONIA_EVALUATION_SEED));
    expect(a.arms).not.toEqual(runSyntheticAmmoniaBenchmark(AMMONIA_DEVELOPMENT_SEED).arms);
    expect(()=>runSyntheticAmmoniaBenchmark(-1)).toThrow();
    expect(()=>runSyntheticAmmoniaBenchmark(1,0)).toThrow();
  });
});


describe('equal-budget adaptive sampling on a new fixed seed',()=>{
  it('compares fixed and adaptive schedules without using future ammonia',()=>{
    const fixed=runSyntheticAmmoniaBenchmark(ADAPTIVE_EVALUATION_SEED,30,'fixed');
    const adaptive=runSyntheticAmmoniaBenchmark(ADAPTIVE_EVALUATION_SEED,30,'adaptive');
    expect(fixed.totalSamples).toBe(120);
    expect(adaptive.totalSamples).toBe(120);
    expect(adaptive.earlySamples).toBeGreaterThan(0);
    expect(fixed.sampleHours.every(h=>JSON.stringify(h)==='[0,6,12,18]')).toBe(true);
    expect(adaptive.sampleHours.every(h=>h.length===4&&h[0]===0&&h.every((t,i)=>i===0||t>h[i-1]!))).toBe(true);
    const paired=fixed.pointErrors.flatMap((v,i)=>{
      const w=adaptive.pointErrors[i];
      return v!==null&&w!==null&&w!==undefined?[[v,w] as const]:[];
    });
    expect(paired.length).toBeGreaterThan(0);
    const result={seed:ADAPTIVE_EVALUATION_SEED,matchedPoints:paired.length,
      fixedPairedMae:paired.reduce((s,p)=>s+p[0],0)/paired.length,
      adaptivePairedMae:paired.reduce((s,p)=>s+p[1],0)/paired.length,
      fixed:{samples:fixed.totalSamples,early:fixed.earlySamples,maxGapHours:fixed.maxGapHours,available:fixed.arms.both.available,stale:fixed.staleAbstentions,byFamily:fixed.byFamily},
      adaptive:{samples:adaptive.totalSamples,early:adaptive.earlySamples,maxGapHours:adaptive.maxGapHours,available:adaptive.arms.both.available,stale:adaptive.staleAbstentions,byFamily:adaptive.byFamily}};
    console.log('MVE002_ADAPTIVE_SAMPLING',JSON.stringify(result));
    expect(adaptive).toEqual(runSyntheticAmmoniaBenchmark(ADAPTIVE_EVALUATION_SEED,30,'adaptive'));
  });
});


describe('bounded adaptive scheduling with fresh repeated seeds',()=>{
  it('retains the four-test budget and enforces maximum seven-hour gaps',()=>{
    const rows=BOUNDED_EVALUATION_SEEDS.map(seed=>{
      const fixed=runSyntheticAmmoniaBenchmark(seed,30,'fixed');
      const adaptive=runSyntheticAmmoniaBenchmark(seed,30,'adaptive');
      const bounded=runSyntheticAmmoniaBenchmark(seed,30,'bounded');
      expect(bounded.totalSamples).toBe(120);
      expect(bounded.maxGapHours).toBeLessThanOrEqual(7);
      expect(bounded.sampleHours.every(h=>h.length===4&&h[0]===0&&h.every((t,i)=>i===0||t>h[i-1]!))).toBe(true);
      const paired=fixed.pointErrors.flatMap((v,i)=>{
        const w=bounded.pointErrors[i];
        return v!==null&&w!==null&&w!==undefined?[[v,w] as const]:[];
      });
      expect(paired.length).toBeGreaterThan(0);
      const fixedMae=paired.reduce((s,p)=>s+p[0],0)/paired.length;
      const boundedMae=paired.reduce((s,p)=>s+p[1],0)/paired.length;
      // Locked noninferiority screen; report failures rather than tune on evaluation data.
      const eligible=bounded.arms.both.available>=fixed.arms.both.available-7 && boundedMae<=fixedMae;
      return {seed,paired:paired.length,fixedMae,boundedMae,eligible,
        fixedAvailable:fixed.arms.both.available,boundedAvailable:bounded.arms.both.available,
        unboundedAvailable:adaptive.arms.both.available,boundedGap:bounded.maxGapHours,
        unboundedGap:adaptive.maxGapHours,early:bounded.earlySamples};
    });
    console.log('MVE003_BOUNDED_SCREEN',JSON.stringify({rows,eligibleSeeds:rows.filter(r=>r.eligible).length,
      decision:rows.every(r=>r.eligible)?'candidate_for_independent_synthetic_review':'retain_fixed_schedule'}));
  });
});
