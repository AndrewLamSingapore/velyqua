/** MVE-002: fictional thermal trajectories; no physical care thresholds or device access. */
import { evaluateFusionBenchmark, type FusionBenchmark } from './fusionBenchmark';
import { forecastTemperature } from './thermalTwin';
import type { Reading } from './types';

export const MVE002_REVISION = 'mve002-thermal-synthetic-v1';
export const DEVELOPMENT_SEED = 731;
export const EVALUATION_SEED = 20261207;
// v1 evaluation is now observed; use a new locked comparison seed for v2.
export const V2_EVALUATION_SEED = 20261208;
export type ThermalStrategy = 'v1' | 'v2_guarded';
const MARKER = 28; // Synthetic event marker only, not a livestock safety limit.
const HORIZON = 2;
const PERIOD = 6;
const DAY = 24;
const at = (day: number, hour: number) => new Date(Date.UTC(2030, 0, 1 + day, hour)).toISOString();
const scenarios = ['stable', 'ramp', 'spike', 'recovery', 'outage', 'bias'] as const;
type Scenario = typeof scenarios[number];
type W = FusionBenchmark['windows'][number];
type Evidence = W['evidence'][number];
type Decision = W['baseline']['decisions'][number];
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
const average = (xs: number[]) => xs.length ? xs.reduce((a,b) => a+b, 0)/xs.length : null;

export function runSyntheticThermalBenchmark(seed = EVALUATION_SEED, days = 30, strategy: ThermalStrategy = 'v1') {
  if (strategy !== 'v1' && strategy !== 'v2_guarded') throw new RangeError('Unknown strategy');
  const guarded = strategy === 'v2_guarded';
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff ||
      !Number.isSafeInteger(days) || days < 1 || days > 365) throw new RangeError('Invalid synthetic benchmark parameters');
  const random = rng(seed);
  const thresholdWindows: W[] = [], forecastWindows: W[] = [];
  const errors: number[] = [];
  let forecastCount = 0, intervalHits = 0, forecastOpportunities = 0;
  const scenarioCounts: Record<Scenario, number> = {stable:0,ramp:0,spike:0,recovery:0,outage:0,bias:0};
  for (let day = 0; day < days; day++) {
    // A balanced set of independent daily trajectories, not one physically continuous tank.
    const scenario = scenarios[day % scenarios.length]!;
    scenarioCounts[scenario]++;
    const tankId = 'fictional-' + seed + '-' + day;
    const onset = 7 + Math.floor(random()*7);
    const base = 25.2 + random()*.6;
    const slope = .30 + random()*.22;
    const truth = Array.from({length: DAY+1}, (_,h) => {
      const drift = Math.max(0,h-onset);
      const ripple = .18*Math.sin(h*Math.PI/6);
      if (scenario==='ramp' || scenario==='outage') return base+ripple+slope*drift;
      if (scenario==='spike') return base+ripple+(h>=onset && h<onset+3 ? 3.3 : 0);
      if (scenario==='recovery') return base+ripple+Math.max(0,1.6-.36*Math.abs(h-onset));
      return base+ripple;
    });
    const first = truth.findIndex(t=>t>=MARKER);
    const evidence: Evidence[] = [];
    const periodicIds: string[] = [];
    const sensor: Reading[] = [];
    const baseline: Decision[] = [], threshold: Decision[] = [], forecast: Decision[] = [];
    let lastPeriodic: {id:string; value:number} | null = null;
    let sensorDisputed = false;
    let lastCrossCheckIds: string[] = [];
    for (let h = 0; h <= DAY; h++) {
      const time = at(day,h);
      const noise = (random()-.5)*.16;
      const referenceNoise = (random()-.5)*.08;
      if (h % PERIOD === 0) {
        const id = tankId+'-p-'+h;
        evidence.push({id,kind:'periodic',tankId,observedAt:time,availableAt:time,rawReference:'reference:'+id});
        periodicIds.push(id);
        lastPeriodic = {id,value:truth[h]!+referenceNoise};
      }
      if (!(scenario==='outage' && h>=onset && h<onset+8)) {
        const id = tankId+'-c-'+h;
        const value = truth[h]!+noise+(scenario==='bias' ? Math.max(0,h-onset)*.35 : 0);
        evidence.push({id,kind:'continuous',tankId,observedAt:time,availableAt:time,rawReference:'sensor:'+id});
        sensor.push({id,parameter:'temperature',unit:'°C',value,observedAt:time,method:'synthetic fixture',sampleSource:'tank'});
      }
      const p = lastPeriodic;
      const latest = sensor[sensor.length-1];
      const current = latest?.observedAt===time ? latest : undefined;
      const baseState: Decision['state'] = p ? (p.value>=MARKER?'warning':'no_warning') : 'unavailable';
      const ids = p ? [p.id] : [];
      baseline.push({at:time,state:baseState,evidenceIds:ids});
      const disagreement = !!current && !!p && h%PERIOD===0 && Math.abs(current.value-p.value)>.5;
      // A failed contemporaneous check remains disputed until a later good check.
      if (guarded && current && p && h%PERIOD===0) {
        sensorDisputed = disagreement;
        lastCrossCheckIds = [p.id,current.id];
      }
      const sensorBlocked = disagreement || (guarded && sensorDisputed);
      const thresholdState: Decision['state'] = baseState==='warning' ? 'warning' :
        !current || sensorBlocked ? 'unavailable' : current.value>=MARKER ? 'warning' : 'no_warning';
      const thresholdIds = [...new Set([ ...ids, ...(current?[current.id]:[]), ...(guarded?lastCrossCheckIds:[]) ])];
      threshold.push({at:time,state:thresholdState,evidenceIds:thresholdIds});
      const recent = sensor.filter(r=>Date.parse(r.observedAt)>=Date.parse(time)-6*3600000);
      // Complete hourly history required; withhold predictions during disagreement or gaps.
      const prediction = current && !sensorBlocked && recent.length===7 && (!guarded || !recent.some(r=>Math.abs(Date.parse(time)-Date.parse(r.observedAt))>6*3600000)) ? forecastTemperature(recent,HORIZON,6) : null;
      // v2 preserves a qualified current threshold decision when forecasting abstains.
      // Demand the lower interval bound for forecast-only warnings; this is a conservative
      // simulation rule, not a calibrated clinical/biological confidence guarantee.
      const forecastState: Decision['state'] = thresholdState==='warning' ? 'warning' :
        !prediction ? (guarded ? thresholdState : 'unavailable') :
        (guarded ? prediction.interval95C.lower : prediction.projectedC)>=MARKER ? 'warning' : 'no_warning';
      const forecastIds = [...new Set([...thresholdIds,...(prediction?recent.map(r=>r.id):[])])];
      forecast.push({at:time,state:forecastState,evidenceIds:forecastIds});
      if(h+HORIZON<=DAY){
        forecastOpportunities++;
        if(prediction){
          const actual=truth[h+HORIZON]!;
          forecastCount++;
          errors.push(Math.abs(prediction.projectedC-actual));
          if(actual>=prediction.interval95C.lower && actual<=prediction.interval95C.upper) intervalHits++;
        }
      }
    }
    const w: W = {id:tankId,tankId,startAt:at(day,0),endAt:at(day,DAY),
      label:{kind:first<0?'no_event':'event',...(first<0?{}:{eventAt:at(day,first)}),
        availableAt:at(day,DAY+1),reference:'withheld-latent-truth:'+tankId,independent:true},
      evidence,baseline:{revision:'periodic-6h-v1',periodicIds,decisions:baseline},
      fusion:{revision:guarded?'hourly-threshold-v2-guarded':'hourly-threshold-v1',periodicIds,decisions:threshold}};
    thresholdWindows.push(w);
    forecastWindows.push({...w,fusion:{revision:guarded?'thermal-forecast-2h-v2-guarded':'thermal-forecast-2h-v1',periodicIds,decisions:forecast}});
  }
  const common = {id:MVE002_REVISION+'-'+seed,mode:'synthetic_fixture' as const,
    protocolReference:'docs/MVE002_SYNTHETIC_THERMAL_PROTOCOL.md',plannedAt:at(-1,0),baselineRevision:'periodic-6h-v1'};
  const thresholdReport = evaluateFusionBenchmark({...common,fusionRevision:guarded?'hourly-threshold-v2-guarded':'hourly-threshold-v1',windows:thresholdWindows});
  const forecastReport = evaluateFusionBenchmark({...common,fusionRevision:guarded?'thermal-forecast-2h-v2-guarded':'thermal-forecast-2h-v1',windows:forecastWindows});
  if(thresholdReport.kind!=='report'||forecastReport.kind!=='report') throw Error('Synthetic benchmark rejected');
  return {revision:MVE002_REVISION,mode:'synthetic_fixture' as const,strategy,seed,days,scenarioCounts,
    thresholdReport,forecastReport,forecastCount,forecastOpportunities,
    meanAbsoluteErrorC:average(errors),intervalCoverage:forecastCount?intervalHits/forecastCount:null,
    limitation:'Independent fictional daily windows; temperature only, no trained model, no validated biology, no real care advice. Simulated marker and intervals are not physical acceptance.'};
}
