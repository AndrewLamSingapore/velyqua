import { describe, expect, it } from 'vitest';
import { DEVELOPMENT_SEED, EVALUATION_SEED, runSyntheticThermalBenchmark } from './syntheticThermalBenchmark';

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
