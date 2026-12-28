import { describe, expect, it } from 'vitest';
import { evaluateTank, previewWaterChange } from './decisionEngine';
import { sampleTank } from './sample';
import { Reading, Tank } from './types';

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const safeReadings: [Reading, Reading, Reading] = [
  { id: 'test-ammonia', parameter: 'ammonia', value: 0, unit: 'mg/L', observedAt: hoursAgo(1), method: 'test fixture' },
  { id: 'test-nitrite', parameter: 'nitrite', value: 0, unit: 'mg/L', observedAt: hoursAgo(1), method: 'test fixture' },
  { id: 'test-nitrate', parameter: 'nitrate', value: 30, unit: 'mg/L', observedAt: hoursAgo(1), method: 'test fixture' }
];
const safeTank: Tank = { ...sampleTank, sourceWaterNitrate: 5, readings: safeReadings };

describe('VELYQUA decision engine', () => {
  it('keeps legacy tank warnings independent of confirmed and uncertain tap tests', () => {
    const positive = { ...safeReadings[1], value: 0.37 };
    const tap = { ...safeReadings[1], observedAt: hoursAgo(0.5), sampleSource: 'tap' as const };
    const tank = { ...safeTank, readings: [positive, tap, safeReadings[0], safeReadings[2]] };
    expect(evaluateTank(tank).state).toBe('needs_attention');
    const confirmed = { ...tap, observedAt: hoursAgo(0.2), sampleSource: 'tank' as const };
    expect(evaluateTank({ ...tank, readings: [confirmed, ...tank.readings], activities: [
      { id: 'tap', type: 'uncertain_nitrite', occurredAt: hoursAgo(0.1), sampleSource: 'tap' }
    ] }).state).toBe('all_clear');
  });

  it('compares consecutive dated body condition entries within each fish or group', () => {
    function observation(date: string, subject: string, status: 'worsening' | 'improving' = 'worsening'): Tank['activities'][number] {
      return { id: date + subject, type: 'body_condition', occurredAt: date + 'T12:00:00Z', bodyCondition: { subject, status, date } };
    }
    const first = observation('2026-11-01', 'Guppy A');
    const second = observation('2026-11-02', 'guppy a');
    const tank = { ...safeTank, activities: [first, second] };
    expect(evaluateTank(tank)).toMatchObject({ state: 'needs_attention', showConditionHistory: true });
    expect(evaluateTank({ ...tank, activities: [first, observation('2026-11-02', 'Guppy B')] }).title).toBe('Worsening body condition needs review');
    expect(evaluateTank({ ...tank, activities: [first, first] }).title).toBe('Worsening body condition needs review');
    expect(evaluateTank({ ...tank, activities: [...tank.activities, observation('2026-11-03', 'Guppy A', 'improving')] }).state).toBe('all_clear');
    expect(evaluateTank({ ...tank, readings: [{ ...safeReadings[1], value: 0.37 }] }).reason).toContain('Nitrite');
  });

  it('keeps an uncertain nitrite result pending until a newer confirmed reading', () => {
    const activities: Tank['activities'] = [{ id: 'uncertain', type: 'uncertain_nitrite', occurredAt: hoursAgo(0.5) }];
    const tank = { ...safeTank, activities };
    expect(evaluateTank(tank)).toMatchObject({ title: 'Retest needed', retestDetail: expect.stringContaining('0 mg/L') });
    expect(evaluateTank({ ...tank, readings: [] }).title).toBe('Retest needed');
    const positive = { ...safeReadings[1], value: 0.37 };
    expect(evaluateTank({ ...tank, readings: [positive] })).toMatchObject({
      state: 'needs_attention', action: expect.stringContaining('Retest needed'), retestDetail: expect.stringContaining('0.37')
    });
    const confirmed = { ...safeReadings[1], observedAt: hoursAgo(0.1) };
    expect(evaluateTank({ ...tank, readings: [confirmed, ...safeReadings] })).toMatchObject({ state: 'all_clear' });
  });

  it('surfaces repeated losses with otherwise clear water and preserves water-hazard priority', () => {
    const activities: Tank['activities'] = [24, 48].map(hours => ({
      id: String(hours), type: 'livestock_loss', occurredAt: hoursAgo(hours)
    }));
    const tank = { ...safeTank, activities };
    expect(evaluateTank(tank)).toMatchObject({ state: 'needs_attention', showLossHistory: true });
    expect(evaluateTank({ ...tank, readings: [] }).showLossHistory).toBe(true);
    expect(evaluateTank({ ...tank, readings: [{ ...safeReadings[1], value: 0.37 }] }).reason).toContain('Nitrite');
    expect(evaluateTank({ ...tank, activities: activities.map(a => ({ ...a, type: 'observation' })) }).state).toBe('all_clear');
    expect(evaluateTank({ ...tank, activities: activities.map(a => ({ ...a, occurredAt: hoursAgo(24) })) }).title).toBe('Recent livestock loss needs follow-up');
    expect(evaluateTank({ ...tank, activities: activities.map(a => ({ ...a, occurredAt: hoursAgo(800) })) }).state).toBe('all_clear');
  });

  it('flags fresh positive nitrite before requesting missing tests', () => {
    const reading = { ...safeReadings[1], value: 0.37 };
    const recommendation = evaluateTank({ ...safeTank, readings: [reading] });
    expect(recommendation.state).toBe('needs_attention');
    expect(recommendation.reason).toContain('Nitrite');
    expect(recommendation.action).toContain('fresh tests for ammonia and nitrate');
  });

  it('requests a fresh nitrite test when the only reading is stale', () => {
    const reading = { ...safeReadings[1], value: 0.37, observedAt: hoursAgo(169) };
    const recommendation = evaluateTank({ ...safeTank, readings: [reading] });
    expect(recommendation.state).toBe('more_information_needed');
    expect(recommendation.action).toMatch(/fresh tests.*nitrite/);
  });

  it('returns all clear for a complete safe test fixture', () => {
    expect(evaluateTank(safeTank).state).toBe('all_clear');
  });

  it('asks the Founding Tank for real tests instead of inventing safety', () => {
    expect(evaluateTank(sampleTank).state).toBe('more_information_needed');
  });

  it('prioritizes confirmed ammonia', () => {
    const readings = safeReadings.map((r) => r.parameter === 'ammonia' ? { ...r, value: 0.25 } : r);
    expect(evaluateTank({ ...safeTank, readings }).state).toBe('needs_attention');
  });

  it('calculates a transparent water-change estimate', () => {
    expect(previewWaterChange(safeTank, 25)?.estimatedNitrate).toBe(23.8);
  });
});

 describe('invalid input must not provide reassurance', () => {
  it.each([-1, NaN, Infinity, -Infinity])('rejects nonphysical nitrogen value %s', value => {
    for (const parameter of ['ammonia', 'nitrite', 'nitrate']) {
      const readings = safeReadings.map(r => r.parameter === parameter ? {...r, value} : r);
      expect(evaluateTank({...safeTank, readings}).state).toBe('more_information_needed');
    }
  });
  it('rejects unsupported units and future timestamps, preserving independently supported hazards', () => {
    const invalid: Reading = {...safeReadings[2], unit:'pH'};
    const readings = [safeReadings[0], safeReadings[1], invalid];
    expect(evaluateTank({...safeTank, readings}).state).toBe('more_information_needed');
    expect(evaluateTank({...safeTank, readings:[safeReadings[0], {...safeReadings[1],value:0.37},invalid]}).state).toBe('needs_attention');
    expect(evaluateTank({...safeTank, readings:[safeReadings[0],safeReadings[1],{...safeReadings[2],observedAt:hoursAgo(-1)}]}).state).toBe('more_information_needed');
  });
  it('does not clear an uncertain test with a newer malformed measurement', () => {
    const activities: Tank['activities']=[{id:'uncertain',type:'uncertain_nitrite',occurredAt:hoursAgo(0.5)}];
    const readings=[safeReadings[0], {...safeReadings[1],value:-1,observedAt:hoursAgo(0.1)},safeReadings[2]];
    expect(evaluateTank({...safeTank,activities,readings}).title).toBe('Retest needed');
  });
  it('refuses invalid scenario values instead of returning impossible arithmetic', () => {
    for(const percentage of [-1,101,NaN,Infinity]) expect(previewWaterChange(safeTank,percentage)).toBeNull();
    for(const sourceWaterNitrate of [-1,NaN,Infinity]) expect(previewWaterChange({...safeTank,sourceWaterNitrate},25)).toBeNull();
    expect(previewWaterChange({...safeTank,readings:[{...safeReadings[2],unit:'pH'}]},25)).toBeNull();
    expect(previewWaterChange(safeTank,0)?.estimatedNitrate).toBe(30);
    expect(previewWaterChange(safeTank,100)?.estimatedNitrate).toBe(5);
  });
});

 describe('concern triage without false reassurance', () => {
  it('does not bridge worsening observations across a stable date',()=>{
    const observation=(date:string,status:'worsening'|'stable'):Tank['activities'][number]=>({id:date,type:'body_condition',occurredAt:date+'T12:00:00Z',bodyCondition:{subject:'CPD',status,date}});
    const activities=[observation('2026-11-01','worsening'),observation('2026-11-02','stable'),observation('2026-11-03','worsening')];
    expect(evaluateTank({...safeTank,activities}).title).toBe('Worsening body condition needs review');
  });
  it('keeps missing cases open despite acceptable water tests and closes only the linked case',()=>{
    const missing:Tank['activities'][number]={id:'missing-a',type:'fish_missing',occurredAt:hoursAgo(2),missingFishName:'Guppy A'};
    const unrelated:Tank['activities'][number]={id:'found-b',type:'fish_found',relatedRecordId:'missing-b',occurredAt:hoursAgo(1)};
    expect(evaluateTank({...safeTank,activities:[missing,unrelated]})).toMatchObject({state:'more_information_needed',showMissingHistory:true});
    expect(evaluateTank({...safeTank,activities:[missing,{...unrelated,relatedRecordId:missing.id,occurredAt:hoursAgo(3)}]}).showMissingHistory).toBe(true);
    expect(evaluateTank({...safeTank,activities:[missing,{...unrelated,relatedRecordId:missing.id}]}).state).toBe('all_clear');
    expect(evaluateTank({...safeTank,activities:[missing,{...unrelated,type:'livestock_loss',relatedRecordId:missing.id}]})).toMatchObject({state:'more_information_needed',showLossHistory:true});
    expect(evaluateTank({...safeTank,activities:[missing],readings:[{...safeReadings[1],value:.37}]}).title).toBe('Confirmed reading needs attention');
  });
});


describe('simultaneous measurement evidence', () => {
  it('does not hide a positive nitrite measurement when equally dated results disagree', () => {
    const positive = { ...safeReadings[1], id: 'positive-tie', value: 0.37 };
    for (const pair of [[safeReadings[1], positive], [positive, safeReadings[1]]]) {
      const recommendation = evaluateTank({ ...safeTank, readings: [safeReadings[0], ...pair, safeReadings[2]] });
      expect(recommendation.state).toBe('needs_attention');
      expect(recommendation.reason).toContain('Nitrite');
      expect(recommendation.action).toContain('disagree');
    }
  });

  it('requires verification of contradictory nitrate tests in either order', () => {
    const conflicting = { ...safeReadings[2], id: 'nitrate-tie', value: 60 };
    for (const pair of [[safeReadings[2], conflicting], [conflicting, safeReadings[2]]]) {
      expect(evaluateTank({ ...safeTank, readings: [...safeReadings.slice(0, 2), ...pair] })).toMatchObject({
        state: 'more_information_needed', title: 'Conflicting water tests need verification'
      });
    }
  });

  it('does not create conflicts from identical results, tap water, or superseded timestamps', () => {
    const duplicate = { ...safeReadings[2], id: 'duplicate' };
    const tap = { ...safeReadings[2], id: 'tap-tie', value: 60, sampleSource: 'tap' as const };
    const older = { ...safeReadings[2], id: 'older', value: 60, observedAt: hoursAgo(2) };
    expect(evaluateTank({ ...safeTank, readings: [...safeReadings, duplicate, tap, older] }).state).toBe('all_clear');
  });
});


describe('malformed simultaneous evidence', () => {
  it('preserves a supported positive result even beside a malformed measurement in either order', () => {
    const malformed = { ...safeReadings[1], id: 'malformed', value: -1 };
    const positive = { ...safeReadings[1], id: 'positive', value: 0.37 };
    for (const pair of [[malformed, positive], [positive, malformed]]) {
      expect(evaluateTank({ ...safeTank, readings: [safeReadings[0], ...pair, safeReadings[2]] })).toMatchObject({
        state: 'needs_attention', reason: expect.stringContaining('Nitrite'),
        action: expect.stringContaining('fresh tests for nitrite')
      });
    }
  });

  it('does not grant reassurance from a zero measurement beside malformed evidence', () => {
    const malformed = { ...safeReadings[1], id: 'malformed-zero', value: -1 };
    for (const pair of [[malformed, safeReadings[1]], [safeReadings[1], malformed]]) {
      expect(evaluateTank({ ...safeTank, readings: [safeReadings[0], ...pair, safeReadings[2]] }).state)
        .toBe('more_information_needed');
    }
  });

  it('does not select an arbitrary nitrate value for water change arithmetic', () => {
    const conflicting = { ...safeReadings[2], id: 'conflict-preview', value: 60 };
    const malformed = { ...safeReadings[2], id: 'malformed-preview', value: -1 };
    for (const other of [conflicting, malformed]) {
      for (const pair of [[safeReadings[2], other], [other, safeReadings[2]]]) {
        expect(previewWaterChange({ ...safeTank, readings: pair }, 25)).toBeNull();
      }
    }
  });

  it('does not clear an uncertain test using conflicting simultaneous results', () => {
    const activities: Tank['activities'] = [{ id: 'uncertain-before-conflict', type: 'uncertain_nitrite', occurredAt: hoursAgo(2) }];
    const positive = { ...safeReadings[1], id: 'conflict-positive', value: 0.37 };
    for (const pair of [[safeReadings[1], positive], [positive, safeReadings[1]]]) {
      const recommendation = evaluateTank({ ...safeTank, readings: [safeReadings[0], ...pair, safeReadings[2]], activities });
      expect(recommendation.state).toBe('needs_attention');
      expect(recommendation.action).toContain('Retest needed for nitrite');
    }
  });
});

describe('breathing report chronology', () => {
  it('keeps a warning open until a correctly dated linked resolution', () => {
    const report: Tank['activities'][number] = { id: 'breath-1', type: 'breathing_observation',
      occurredAt: hoursAgo(2), breathing: { subject: 'Fish A', behavior: 'gasping', active: true } };
    const closure: Tank['activities'][number] = { id: 'close-1', type: 'breathing_resolved',
      relatedRecordId: report.id, occurredAt: hoursAgo(1) };
    const assess = (activities: Tank['activities']) => evaluateTank({ ...safeTank, activities });
    for (const invalid of [
      { ...closure, occurredAt: hoursAgo(3) },
      { ...closure, occurredAt: hoursAgo(-1) },
      { ...closure, occurredAt: 'invalid' },
      { ...closure, relatedRecordId: 'different-case' }
    ]) {
      expect(assess([invalid, report])).toMatchObject({ state: 'needs_attention', showBreathingHistory: true });
    }
    expect(assess([{ ...report, occurredAt: 'invalid' }, closure]).state).toBe('needs_attention');
    expect(assess([closure, report]).state).toBe('all_clear');
  });
});

describe('missing report chronology', () => {
  it('retains a missing-fish concern when the original timestamp cannot establish chronology', () => {
    const missing: Tank['activities'][number] = { id: 'missing-uncertain', type: 'fish_missing', occurredAt: hoursAgo(2) };
    const found: Tank['activities'][number] = { id: 'found-uncertain', type: 'fish_found', relatedRecordId: missing.id, occurredAt: hoursAgo(1) };
    for (const occurredAt of ['invalid', hoursAgo(-1)]) {
      for (const activities of [[{ ...missing, occurredAt }], [{ ...missing, occurredAt }, found]]) {
        expect(evaluateTank({ ...safeTank, activities })).toMatchObject({
          state: 'more_information_needed', showMissingHistory: true
        });
      }
    }
    for (const occurredAt of ['invalid', hoursAgo(-1), hoursAgo(3)]) {
      expect(evaluateTank({ ...safeTank, activities: [missing, { ...found, occurredAt }] })).toMatchObject({
        state: 'more_information_needed', showMissingHistory: true
      });
    }
    expect(evaluateTank({ ...safeTank, activities: [missing, found] }).state).toBe('all_clear');
  });
});

describe('uncertain test chronology', () => {
  it.each(['ammonia', 'nitrite'] as const)('requires a strictly later confirmation for %s', parameter => {
    const reading = safeReadings.find(item => item.parameter === parameter)!;
    const activity: Tank['activities'][number] = {
      id: 'tied-uncertain', type: `uncertain_${parameter}`, occurredAt: reading.observedAt
    };
    const tank = { ...safeTank, activities: [activity] };
    expect(evaluateTank(tank).title).toBe('Retest needed');
    expect(evaluateTank({ ...tank, readings: [...tank.readings, { ...reading, id: 'later-confirmation', observedAt: hoursAgo(0.1) }] }).state).toBe('all_clear');
    expect(evaluateTank({ ...tank, readings: tank.readings.map(item => item.parameter === parameter ? { ...item, value: 0.37 } : item) }).action).toContain('Retest needed');
  });
  it('does not hide uncertainty with malformed or future chronology; tap samples remain separate', () => {
    const activity: Tank['activities'][number] = { id: 'unknown', type: 'uncertain_nitrite', occurredAt: 'invalid' };
    for (const occurredAt of ['invalid', hoursAgo(-1)]) {
      expect(evaluateTank({ ...safeTank, activities: [{ ...activity, occurredAt }] }).title).toBe('Retest needed');
      expect(evaluateTank({ ...safeTank, activities: [{ ...activity, occurredAt, sampleSource: 'tap' }] }).state).toBe('all_clear');
    }
  });
});

describe('unverifiable measurement chronology', () => {
  it('preserves a recent positive result and requests verification in either array order', () => {
    const positive = { ...safeReadings[1], value: 0.37 };
    for (const observedAt of ['invalid', hoursAgo(-1)]) {
      const unknown = { ...safeReadings[1], id: 'unknown-time', observedAt };
      for (const pair of [[positive, unknown], [unknown, positive]]) {
        const tank = { ...safeTank, readings: [safeReadings[0], ...pair, safeReadings[2]] };
        expect(evaluateTank(tank)).toMatchObject({ state: 'needs_attention', action: expect.stringContaining('nitrite') });
        expect(evaluateTank({ ...tank, readings: tank.readings.map(item => item.parameter === 'nitrite' ? { ...item, value: 0 } : item) }).state).toBe('more_information_needed');
      }
    }
  });
  it('refuses nitrate arithmetic with unverifiable tank chronology but not tap chronology', () => {
    const unknown = { ...safeReadings[2], id: 'bad-date', observedAt: 'invalid' };
    expect(previewWaterChange({ ...safeTank, readings: [...safeReadings, unknown] }, 25)).toBeNull();
    expect(previewWaterChange({ ...safeTank, readings: [...safeReadings, { ...unknown, sampleSource: 'tap' }] }, 25)?.estimatedNitrate).toBe(23.8);
  });
});
