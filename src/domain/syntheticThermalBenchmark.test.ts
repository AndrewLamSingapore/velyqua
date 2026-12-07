import { describe, expect, it } from 'vitest';
import { DEVELOPMENT_SEED, EVALUATION_SEED, V2_EVALUATION_SEED, runSyntheticThermalBenchmark } from './syntheticThermalBenchmark';

describe('MVE-002 synthetic thermal benchmark', () => {
  it('scores held-out fictional windows with identical periodic comparator', () => {
    const result=runSyntheticThermalBenchmark(EVALUATION_SEED);
    expect(result.thresholdReport.paired).toBe(30);
    expect(result.forecastReport.paired).toBe(30);
    expect(result.thresholdReport.excluded).toBe(0);
    expect(result.forecastReport.excluded).toBe(0);
    expect(result.thresholdReport.baseline).toEqual(result.forecastReport.baseline);
    expect(result.forecastReport.positiveWindows).toBeGreaterThan(0);
    expect(result.forecastReport.negativeWindows).toBeGreaterThan(0);
    expect(result.forecastCount).toBeGreaterThan(0);
    expect(result.forecastCount).toBeLessThan(result.forecastOpportunities);
    expect(result.meanAbsoluteErrorC).not.toBeNull();
    expect(result.mode).toBe('synthetic_fixture');
    console.log('MVE002_HELD_OUT', JSON.stringify({
      seed:result.seed,days:result.days,positive:result.forecastReport.positiveWindows,
      negative:result.forecastReport.negativeWindows,periodic:result.forecastReport.baseline,
      threshold:result.thresholdReport.fusion,forecast:result.forecastReport.fusion,
      thresholdPairedGain:result.thresholdReport.meanPairedLeadGainHours,
      forecastPairedGain:result.forecastReport.meanPairedLeadGainHours,
      forecastCount:result.forecastCount,forecastOpportunities:result.forecastOpportunities,
      meanAbsoluteErrorC:result.meanAbsoluteErrorC,intervalCoverage:result.intervalCoverage
    }));
  });
  it('is reproducible and uses distinct development and evaluation trajectories', () => {
    expect(runSyntheticThermalBenchmark(EVALUATION_SEED)).toEqual(runSyntheticThermalBenchmark(EVALUATION_SEED));
    expect(runSyntheticThermalBenchmark(DEVELOPMENT_SEED)).not.toEqual(runSyntheticThermalBenchmark(EVALUATION_SEED));
    expect(()=>runSyntheticThermalBenchmark(-1)).toThrow();
    expect(()=>runSyntheticThermalBenchmark(1,0)).toThrow();
  });
});


describe('MVE-002 guarded candidate, new held-out seed', () => {
  it('preserves the original result and reports all outcomes on matched new windows', () => {
    const original = runSyntheticThermalBenchmark(EVALUATION_SEED);
    expect(original.forecastReport.fusion.detected).toBe(11);
    expect(original.forecastReport.fusion.falseAlarms).toBe(6);
    expect(original.forecastReport.fusion.negativeUnavailable).toBe(9);
    const v1 = runSyntheticThermalBenchmark(V2_EVALUATION_SEED,30,'v1');
    const v2 = runSyntheticThermalBenchmark(V2_EVALUATION_SEED,30,'v2_guarded');
    expect(v1.forecastReport.baseline).toEqual(v2.forecastReport.baseline);
    expect(v1.forecastReport.positiveWindows).toBe(v2.forecastReport.positiveWindows);
    expect(v2.forecastReport.paired).toBe(30);
    expect(v2.forecastReport.excluded).toBe(0);
    expect(v2.forecastCount).toBeGreaterThan(0);
    expect(v2.forecastCount).toBeLessThanOrEqual(v1.forecastCount);
    expect(v2).toEqual(runSyntheticThermalBenchmark(V2_EVALUATION_SEED,30,'v2_guarded'));
    for(const result of [v1,v2]) console.log('MVE002_V2_COMPARISON',JSON.stringify({
      strategy:result.strategy,seed:result.seed,positive:result.forecastReport.positiveWindows,
      negative:result.forecastReport.negativeWindows,periodic:result.forecastReport.baseline,
      threshold:result.thresholdReport.fusion,forecast:result.forecastReport.fusion,
      forecastCount:result.forecastCount,forecastOpportunities:result.forecastOpportunities,
      meanAbsoluteErrorC:result.meanAbsoluteErrorC,intervalCoverage:result.intervalCoverage,
      forecastPairedGain:result.forecastReport.meanPairedLeadGainHours
    }));
  });
});
