import { describe, it, expect } from 'vitest';
import { publicProofStep, publicProofSteps } from './publicProofScenario';

describe('public fictional evidence walkthrough', () => {
  it('retains the four educational steps and original comparison values', () => {
    expect(publicProofSteps).toHaveLength(4);
    expect(publicProofStep(1, false).water).toBe('6.7 mg/L');
    expect(publicProofStep(1, false).behaviour).toBe('26% surface occupancy');
  });
  it('never invents an oxygen value when the fictional measurement is unavailable', () => {
    const missing = publicProofStep(1, true);
    expect(missing.water).toBe('Unavailable');
    expect(missing.behaviour).toBe('26% surface occupancy');
    expect(missing.detail).toContain('cannot establish oxygen levels or a cause');
    expect(missing.action).toContain('do not delay necessary care');
  });
  it('does not change the other steps or imply a follow-up outcome', () => {
    for (const index of [0, 2, 3]) expect(publicProofStep(index, true)).toEqual(publicProofStep(index, false));
    expect(publicProofStep(3, true).behaviour).toBe('No outcome inferred');
    expect(publicProofStep(-1, false)).toEqual(publicProofStep(0, false));
  });
});
