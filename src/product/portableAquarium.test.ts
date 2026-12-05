import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { syntheticAquarium, syntheticScenarios } from './syntheticAquarium';

const script = fileURLToPath(new URL('../../scripts/portable-aquarium.py', import.meta.url));
function run(scenario: string, percentage: number, nitrate: number) {
  return spawnSync(process.env.PYTHON || 'python3', [
    '-I', '-S', script, '--scenario', scenario, '--percentage', String(percentage),
    '--source-nitrate', String(nitrate),
  ], { encoding: 'utf8', timeout: 15000, maxBuffer: 1024 * 1024 });
}

describe('portable Python synthetic laboratory', () => {
  it('matches the complete owning recommendation and arithmetic across all five scenarios', () => {
    for (const {id} of syntheticScenarios) {
      for (const [percentage, nitrate] of [[0,0],[25,5],[50,60],[100,100],[33.3,12.7],[1.25,0],[0.1,99.9]] as const) {
        const actual = syntheticAquarium(id, percentage, nitrate);
        const result = run(id, percentage, nitrate);
        expect(result.status, result.stderr || String(result.error)).toBe(0);
        const portable = JSON.parse(result.stdout);
        expect(portable.recommendation).toEqual(actual.recommendation);
        expect(portable.preview).toEqual(actual.preview);
        expect(portable.synthetic_only).toBe(true);
        expect(portable.model_calls).toBe(0);
        expect(portable.actuation_allowed).toBe(false);
      }
    }
  }, 60000);

  it('fails closed for unknown scenarios and nonfinite or out-of-range inputs', () => {
    for (const value of [-1,101,NaN,Infinity]) {
      expect(run('baseline',value,5).status).toBe(2);
      expect(run('baseline',25,value).status).toBe(2);
    }
    expect(run('real-tank',25,5).status).toBe(2);
  }, 30000);
});
