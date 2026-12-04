import { describe, expect, it } from 'vitest';
import { Reading } from './types';
import { forecastTemperature } from './thermalTwin';

function reading(hour: number, value: number): Reading {
  return {
    id: `r-${hour}`,
    parameter: 'temperature',
    value,
    unit: '°C',
    observedAt: new Date(Date.UTC(2026, 7, 30, hour, 0, 0)).toISOString(),
    method: 'sensor',
  };
}

describe('thermal twin v0', () => {
  it('requires enough history', () => {
    expect(forecastTemperature([reading(1, 25), reading(2, 25.2)])).toBeNull();
  });

  it('projects a rising temperature trajectory', () => {
    const result = forecastTemperature([
      reading(1, 25), reading(2, 25.2), reading(3, 25.4), reading(4, 25.6), reading(5, 25.8), reading(6, 26),
    ], 2, 6);
    expect(result).not.toBeNull();
    expect(result!.slopeCPerHour).toBeGreaterThan(0.15);
    expect(result!.projectedC).toBeGreaterThan(26.3);
    expect(result!.confidence).toBe('partial');
    expect(result!.interval95C.lower).toBeLessThan(result!.projectedC);
    expect(result!.interval95C.upper).toBeGreaterThan(result!.projectedC);
  });

  it('does not invent a trend from a stable series', () => {
    const result = forecastTemperature([
      reading(1, 25), reading(2, 25), reading(3, 25), reading(4, 25), reading(5, 25), reading(6, 25), reading(7, 25), reading(8, 25),
    ]);
    expect(Math.abs(result!.slopeCPerHour)).toBeLessThan(0.001);
    expect(result!.projectedC).toBeCloseTo(25, 3);
    expect(result!.confidence).toBe('strong');
    expect(result!.anomaly.detected).toBe(false);
    expect(result!.changePoint.detected).toBe(false);
  });

  it('detects a robust anomaly and sustained change point without calling it calibrated', () => {
    const result = forecastTemperature([
      reading(1, 25), reading(2, 25), reading(3, 25), reading(4, 26), reading(5, 26), reading(6, 26),
    ], 1, 6)!;
    expect(result.anomaly.detected).toBe(true);
    expect(result.changePoint.detected).toBe(true);
    expect(result.calibration.status).toBe('unknown');
  });

  it('applies declared calibration and carries uncertainty into the interval', () => {
    const calibrated = [reading(1, 25),reading(2,25.1),reading(3,25.2)].map(item=>({...item,calibration:{calibratedAt:'2026-08-29T00:00:00Z',reference:'traceable-thermometer',offset:.2,uncertainty:.15}}));
    const result=forecastTemperature(calibrated)!;
    expect(result.calibration).toEqual({status:'declared',maxUncertaintyC:.15});
    expect(result.currentC).toBeCloseTo(25.4);
  });
});

describe('thermal forecast evidence boundaries', () => {
  const readings = () => [reading(1, 25), reading(2, 25.2), reading(3, 25.4)];
  it('abstains for invalid time windows and horizons', () => {
    for (const bad of [NaN, Infinity, -1, 0]) {
      expect(forecastTemperature(readings(), bad, 6)).toBeNull();
      expect(forecastTemperature(readings(), 2, bad)).toBeNull();
    }
  });
  it('abstains for duplicate observation timestamps', () => {
    expect(forecastTemperature([reading(1, 25), reading(1, 26), reading(2, 25)])).toBeNull();
  });
  it('does not use tap-water temperatures in tank forecasts', () => {
    expect(forecastTemperature([...readings(), {...reading(4, 50), sampleSource: 'tap'}])!.currentC).toBe(25.4);
  });
  it('abstains for invalid units, values and dates', () => {
    for (const bad of [{unit: 'ppm' as const}, {value: NaN}, {observedAt: 'invalid'}]) {
      expect(forecastTemperature([...readings(), {...reading(4, 26), ...bad}])).toBeNull();
    }
  });
  it('abstains for invalid calibration instead of producing nonfinite or misleading estimates', () => {
    for (const bad of [{offset: NaN}, {uncertainty: -1}, {uncertainty: Infinity}]) {
      const calibration = {calibratedAt: '2026-08-29T00:00:00Z', reference: 'synthetic', offset: 0, uncertainty: 0.1, ...bad};
      expect(forecastTemperature([...readings(), {...reading(4, 26), calibration}])).toBeNull();
    }
  });
  it('abstains when arithmetic overflows', () => {
    expect(forecastTemperature([reading(1, 1e308), reading(2, 1e308), reading(3, 1e308)])).toBeNull();
  });
});
