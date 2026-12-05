import { syntheticReasonChinese } from './syntheticAquariumChinese';
import { describe, expect, it, vi } from 'vitest';
import { syntheticAquarium } from './syntheticAquarium';

describe('isolated synthetic aquarium lab', () => {
  it('uses real care rules and arithmetic without network calls', () => {
    const blocked = vi.spyOn(globalThis, 'fetch').mockImplementation(() => { throw new Error('Network forbidden'); });
    try {
      expect(syntheticAquarium('baseline',25,5).recommendation.state).toBe('all_clear');
      expect(syntheticAquarium('missing',25,5).recommendation.state).toBe('more_information_needed');
      expect(syntheticAquarium('stale',25,5).recommendation.state).toBe('more_information_needed');
      expect(syntheticAquarium('nitrite',25,5).recommendation.state).toBe('needs_attention');
      expect(syntheticAquarium('nitrate',25,5).recommendation.state).toBe('needs_attention');
      expect(syntheticAquarium('baseline',25,5).preview?.estimatedNitrate).toBe(23.8);
      expect(syntheticAquarium('baseline',0,5).preview?.estimatedNitrate).toBe(30);
      expect(syntheticAquarium('baseline',50,60).preview?.estimatedNitrate).toBe(45);
      expect(blocked).not.toHaveBeenCalled();
    } finally { blocked.mockRestore(); }
  });
  it('rejects invalid inputs and never creates owner records', () => {
    for (const value of [-1,101,NaN,Infinity]) {
      expect(() => syntheticAquarium('baseline',value,5)).toThrow();
      expect(() => syntheticAquarium('baseline',25,value)).toThrow();
    }
    const first = syntheticAquarium('baseline',25,5);
    const reading = first.readings[0];
    if (!reading) throw new Error('Missing synthetic ammonia fixture');
    reading.value = 999;
    expect(syntheticAquarium('baseline',25,5).readings[0]?.value).toBe(0);
  });
});


it('Chinese teaching explanations stay bound to actual rule output', () => {
  for (const scenario of ['baseline','missing','stale','nitrite','nitrate'] as const) {
    const actual = syntheticAquarium(scenario, 25, 5);
    expect(syntheticReasonChinese(scenario, actual.recommendation.reason)).not.toContain('中文解释待复核');
    expect(syntheticReasonChinese(scenario, 'changed rule')).toContain('中文解释待复核');
  }
});
