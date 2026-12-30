import { AquaState, Reading, Recommendation, Tank, WaterChangePreview, WaterParameter } from './types';
import { usableNitrogenReading } from './readingValidation';

const tankReadings = (tank: Tank, parameter: WaterParameter) =>
  tank.readings.filter(reading => reading.parameter === parameter && reading.sampleSource !== 'tap');

const verifiedTime = (reading: Reading, now: number) => {
  const instant = Date.parse(reading.observedAt);
  return Number.isFinite(instant) && instant <= now;
};

const latest = (tank: Tank, parameter: WaterParameter) => {
  const now = Date.now();
  return tankReadings(tank, parameter)
    .filter(reading => verifiedTime(reading, now))
    .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))[0];
};

// A timestamp that cannot establish ordering must not silently disappear from a decision.
const hasUnverifiableTime = (tank: Tank, parameter: WaterParameter) => {
  const now = Date.now();
  return tankReadings(tank, parameter).some(reading => !verifiedTime(reading, now));
};

// Include malformed values at the selected instant as evidence requiring
// verification; a valid sibling may still establish an attention signal.
function latestGroup(tank: Tank, reading: Reading | undefined): Reading[] {
  if (!reading) return [];
  const instant = Date.parse(reading.observedAt);
  if (!Number.isFinite(instant)) return [reading];
  return tank.readings.filter(candidate => candidate.parameter === reading.parameter &&
    candidate.sampleSource !== 'tap' && Date.parse(candidate.observedAt) === instant);
}

function coherentGroup(group: Reading[]): boolean {
  return group.length > 0 && group.every(usableNitrogenReading) &&
    new Set(group.map(reading => reading.value)).size === 1;
}

const ageHours = (iso: string) => (Date.now() - Date.parse(iso)) / 3_600_000;

const result = (state: AquaState, values: Omit<Recommendation, 'state'>): Recommendation => ({ state, ...values });

/** Unverifiable chronology must never close a specific keeper concern. */
function hasDatedClosure(tank: Tank, item: Tank['activities'][number], types: Tank['activities'][number]['type'][], now: number): boolean {
  const observed = Date.parse(item.occurredAt);
  if (!Number.isFinite(observed) || observed > now) return false;
  return tank.activities.some(outcome => {
    if (!types.includes(outcome.type) || outcome.relatedRecordId !== item.id) return false;
    const closed = Date.parse(outcome.occurredAt);
    return Number.isFinite(closed) && closed >= observed && closed <= now;
  });
}

export function activeBreathingReports(tank: Tank) {
  const now = Date.now();
  return tank.activities.filter(item => item.type === 'breathing_observation' && item.breathing?.active &&
    !hasDatedClosure(tank, item, ['breathing_resolved'], now));
}

/** Preserve open cases until a dated, linked keeper outcome closes that specific case. */
export function activeMissingReports(tank: Tank) {
  const now = Date.now();
  return tank.activities.filter(item => item.type === 'fish_missing' &&
    !hasDatedClosure(tank, item, ['fish_found', 'livestock_loss'], now));
}

export function evaluateTank(tank: Tank): Recommendation {
  const report = activeBreathingReports(tank)[0];
  if (report?.breathing) {
    return result('needs_attention', {
      title: 'Check the affected fish now',
      reason: `You reported ${report.breathing.behavior} in ${report.breathing.subject} and marked it as ongoing.`,
      action: 'Check the fish and aeration now. Measure dissolved oxygen if you can.',
      confidence: 'partial', estimatedMinutes: 1, evidence: ['Keeper-reported breathing behavior'], showBreathingHistory: true
    });
  }
  const assessment = evaluateConfirmedEvidence(tank);
  const pending = (['nitrite', 'ammonia'] as const).flatMap(parameter => {
    const confirmed = latest(tank, parameter);
    const cutoff = usableNitrogenReading(confirmed) && coherentGroup(latestGroup(tank, confirmed)) && !hasUnverifiableTime(tank, parameter) && ageHours(confirmed.observedAt) >= 0 ? Date.parse(confirmed.observedAt) : -Infinity;
    const uncertain = tank.activities.some(activity => {
      if (activity.type !== `uncertain_${parameter}` || activity.sampleSource === 'tap') return false;
      const observed = Date.parse(activity.occurredAt);
      // Equal or unverifiable chronology cannot prove that the confirmed test superseded uncertainty.
      return !Number.isFinite(observed) || observed >= cutoff;
    });
    if (!uncertain) return [];
    const detail = usableNitrogenReading(confirmed)
      ? `Last confirmed ${parameter}: ${confirmed.value} ${confirmed.unit} · ${new Date(confirmed.observedAt).toLocaleString()}`
      : `No confirmed ${parameter} reading yet.`;
    return [{ parameter, detail }];
  });
  if (!pending.length) return assessment;
  const parameters = pending.map(item => item.parameter).join(' and ');
  const retestDetail = pending.map(item => item.detail).join('\n');
  if (assessment.state === 'needs_attention') {
    return { ...assessment, action: assessment.action + ` Retest needed for ${parameters}.`, retestDetail };
  }
  return result('more_information_needed', {
    title: 'Retest needed', reason: `Uncertain tank test: ${parameters}.`,
    action: `Repeat tank testing for ${parameters} and record the confirmed result.`,
    confidence: 'limited', estimatedMinutes: 5, evidence: pending.map(item => `Keeper-recorded uncertain ${item.parameter} test`), retestDetail
  });
}

function evaluateConfirmedEvidence(tank: Tank): Recommendation {
  const ammonia = latest(tank, 'ammonia');
  const nitrite = latest(tank, 'nitrite');
  const nitrate = latest(tank, 'nitrate');
  const nitrogen = { ammonia, nitrite, nitrate };
  const fresh = (reading: typeof nitrite) => {
    const age = usableNitrogenReading(reading) ? ageHours(reading.observedAt) : NaN;
    return age >= 0 && age <= 168;
  };
  // Simultaneous confirmed measurements can disagree. Never let array order
  // hide a supported positive ammonia/nitrite result or grant reassurance.
  const simultaneous = (reading: typeof nitrite) => {
    return latestGroup(tank, reading).filter(candidate => usableNitrogenReading(candidate) && fresh(candidate));
  };
  const groups = [ammonia, nitrite, nitrate].map(simultaneous);
  const conflicts = groups.filter(group => new Set(group.map(reading => reading.value)).size > 1);
  const concern = [...(groups[0] ?? []), ...(groups[1] ?? [])].find(reading => reading.value > 0);
  const pending = (Object.keys(nitrogen) as (keyof typeof nitrogen)[]).filter(parameter => !fresh(nitrogen[parameter]) ||
    hasUnverifiableTime(tank, parameter) || latestGroup(tank, nitrogen[parameter]).some(candidate => !usableNitrogenReading(candidate)));

  if (concern) {
    return result('needs_attention', {
      title: 'Confirmed reading needs attention',
      action: 'Verify the result now and prepare a conservative partial water change.' +
        (pending.length ? ` Follow up with fresh tests for ${pending.join(' and ')}.` : '') +
        (conflicts.length ? ' Simultaneous confirmed results disagree; repeat the conflicting tests.' : ''),
      reason: `${concern.parameter === 'ammonia' ? 'Ammonia' : 'Nitrite'} is above zero in a confirmed recent test.`,
      confidence: 'strong', estimatedMinutes: 10,
      evidence: ['Fresh confirmed owner reading', 'Rule OA-FW-URG-001']
    });
  }

  const lossDays = new Set(tank.activities
    .filter(activity => activity.type === 'livestock_loss' && ageHours(activity.occurredAt) >= 0 && ageHours(activity.occurredAt) <= 30 * 24)
    .map(activity => new Date(activity.occurredAt).toDateString()));
  if (lossDays.size >= 2) {
    return result('needs_attention', {
      title: 'Repeated livestock losses need attention',
      reason: 'You recorded livestock losses on separate dates in the past 30 days.',
      action: 'Review the dated observations and check the remaining livestock.',
      confidence: 'partial', estimatedMinutes: 5,
      evidence: ['Keeper-recorded livestock losses'], showLossHistory: true
    });
  }

  // One latest correction per subject/date. A stable or improving intervening
  // observation breaks a worsening streak; one worsening observation still needs review.
  const subjects = new Map<string, Map<string, NonNullable<Tank['activities'][number]['bodyCondition']>>>();
  for (const activity of [...tank.activities].sort((a,b) =>
    (b.updatedAt ?? b.occurredAt).localeCompare(a.updatedAt ?? a.occurredAt))) {
    const entry = activity.bodyCondition;
    if (activity.type !== 'body_condition' || !entry?.subject.trim() ||
      !Number.isFinite(Date.parse(entry.date)) || ageHours(activity.occurredAt) < 0 || !Number.isFinite(Date.parse(activity.occurredAt))) continue;
    const key = entry.subject.trim().toLowerCase();
    const dates = subjects.get(key) ?? new Map();
    if (!dates.has(entry.date)) dates.set(entry.date, entry);
    subjects.set(key, dates);
  }
  let singleWorsening: NonNullable<Tank['activities'][number]['bodyCondition']> | undefined;
  for (const dates of subjects.values()) {
    const [newer, older] = [...dates.values()].sort((a,b) => b.date.localeCompare(a.date));
    if (newer?.status !== 'worsening') continue;
    if (older?.status === 'worsening') return result('needs_attention', {
      title: 'Repeated worsening body condition',
      reason: `You recorded worsening body condition for ${newer.subject} on ${older.date} and ${newer.date}.`,
      action: 'Review the dated observations for this fish or group.',
      confidence: 'partial', estimatedMinutes: 5,
      evidence: ['Keeper-recorded body condition'], showConditionHistory: true
    });
    singleWorsening ??= newer;
  }
  if (singleWorsening) return result('needs_attention', {
    title: 'Worsening body condition needs review',
    reason: `You recorded worsening body condition for ${singleWorsening.subject} on ${singleWorsening.date}. Water tests alone cannot resolve this observation.`,
    action: 'Observe the affected fish at its next feeding and record what you see.',
    confidence: 'partial', estimatedMinutes: 5,
    evidence: ['Keeper-recorded body condition', 'Cause not established'], showConditionHistory: true
  });
  const missing = activeMissingReports(tank);
  if (missing.length) return result('more_information_needed', {
    title: 'Missing fish report needs follow-up',
    reason: `${missing.length} keeper-recorded missing fish report(s) remain unresolved. Missing does not mean dead.`,
    action: 'Check the reported fish or group and record the outcome.',
    confidence: 'limited', estimatedMinutes: 5,
    evidence: ['Unresolved keeper observation', 'Outcome unknown'], showMissingHistory: true
  });
  if (lossDays.size === 1) return result('more_information_needed', {
    title: 'Recent livestock loss needs follow-up',
    reason: 'A loss was recorded in the past 30 days. The cause and current condition of the remaining livestock are not established.',
    action: 'Check the remaining livestock and record their current condition.',
    confidence: 'limited', estimatedMinutes: 5,
    evidence: ['Keeper-recorded livestock loss', 'Cause not established'], showLossHistory: true
  });

  if (!ammonia || !nitrite || !nitrate) {
    return result('more_information_needed', {
      title: 'One water test will make this clearer',
      action: `Record fresh tests for ${pending.join(', ')}`,
      reason: 'VELYQUA will not claim the tank is clear while a decision-critical reading is missing.',
      confidence: 'limited', estimatedMinutes: 5,
      evidence: ['Missing nitrogen-cycle reading']
    });
  }

  if (pending.length) {
    return result('more_information_needed', {
      title: 'Your water picture needs verification',
      action: `Run fresh tests for ${pending.join(' and ')}`,
      reason: 'A decision-critical reading is stale, future-dated, malformed or has an unsupported unit.',
      confidence: 'limited', estimatedMinutes: 5,
      evidence: ['Freshness rule OA-FW-001']
    });
  }

  if (conflicts.length) {
    const parameters = conflicts.map(group => group[0]?.parameter).filter(Boolean).join(' and ');
    return result('more_information_needed', {
      title: 'Conflicting water tests need verification',
      reason: `Confirmed tank readings for ${parameters} disagree at the same recorded time.`,
      action: 'Repeat the conflicting tests and record the confirmed results.',
      confidence: 'limited', estimatedMinutes: 5,
      evidence: ['Simultaneous confirmed readings disagree', 'No reassuring inference from conflicting measurements']
    });
  }

  if (nitrate.value >= 40) {
    return result('needs_attention', {
      title: 'Nitrate is worth reducing',
      action: 'Preview a modest water change',
      reason: `The latest nitrate reading is ${nitrate.value} mg/L. VELYQUA recommends comparing small changes before acting.`,
      confidence: 'strong', estimatedMinutes: 5,
      evidence: ['Latest nitrate reading', 'Rule OA-FW-NO3-001']
    });
  }

  return result('all_clear', {
    title: 'Nothing urgent stands out',
    action: 'No action needed now',
    reason: 'Recent ammonia and nitrite are zero, and nitrate is below the current attention threshold.',
    confidence: 'strong', estimatedMinutes: 0,
    evidence: ['Recent confirmed water test', 'Rule set 0.1.0']
  });
}

export function previewWaterChange(tank: Tank, percentage: number): WaterChangePreview | null {
  const nitrate = latest(tank, 'nitrate');
  if (hasUnverifiableTime(tank, 'nitrate') || !usableNitrogenReading(nitrate) || !coherentGroup(latestGroup(tank, nitrate)) || ageHours(nitrate.observedAt) < 0 ||
      tank.sourceWaterNitrate === undefined || !Number.isFinite(tank.sourceWaterNitrate) || tank.sourceWaterNitrate < 0 ||
      !Number.isFinite(percentage) || percentage < 0 || percentage > 100) return null;
  const fraction = percentage / 100;
  return {
    percentage,
    currentNitrate: nitrate.value,
    sourceNitrate: tank.sourceWaterNitrate,
    estimatedNitrate: Number((nitrate.value * (1 - fraction) + tank.sourceWaterNitrate * fraction).toFixed(1)),
    limitation: 'Arithmetic estimate only. It does not predict biological change, mixing error or future waste production.'
  };
}
