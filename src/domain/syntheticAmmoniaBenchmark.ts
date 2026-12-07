/** Offline synthetic information-value experiment, not an ammonia monitor or care rule. */
import { estimateAmmoniaSpeciation, type AmmoniaInputs } from './ammoniaSpeciation';

export const SYNTHETIC_AMMONIA_REVISION = 'mve002-ammonia-information-value-v1';
export const AMMONIA_DEVELOPMENT_SEED = 819;
export const AMMONIA_EVALUATION_SEED = 20261209;
export const ADAPTIVE_EVALUATION_SEED = 20261210;
export const BOUNDED_EVALUATION_SEEDS = [20261211,20261212,20261213,20261214] as const;
export type SamplingStrategy = 'fixed' | 'adaptive' | 'bounded';
const HOUR = 3600000;
const period = 6;
const maxAge = 4 * HOUR;
const policy = { maxAgeMs: maxAge, maxSkewMs: maxAge };
const at = (d:number,h:number) => new Date(Date.UTC(2031,0,1+d,h)).toISOString();
const families = ['stable','ph_shift','thermal_shift','ammonia_rise','coupled','missing_sensor'] as const;
type Family = typeof families[number];
const arms = ['periodic','ph_only','temperature_only','both'] as const;
type Arm = typeof arms[number];
type Point = { ammonia:number; ph:number; temperature:number };
type Stat = { available:number; unavailable:number; totalError:number; pairedError:number; pairedCount:number };
function rng(seed:number) {
  let s=seed>>>0;
  return () => {s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
}
// Latent reference uses the same equilibrium family as the tested estimator.
// This is intentionally an information-value experiment, not independent chemistry validation.
function reference(p:Point) {
  return p.ammonia * (17.031/14.007) / (1+10**(0.09018+2729.92/(273.2+p.temperature)-p.ph));
}
const stats=():Record<Arm,Stat>=>({
  periodic:{available:0,unavailable:0,totalError:0,pairedError:0,pairedCount:0},
  ph_only:{available:0,unavailable:0,totalError:0,pairedError:0,pairedCount:0},
  temperature_only:{available:0,unavailable:0,totalError:0,pairedError:0,pairedCount:0},
  both:{available:0,unavailable:0,totalError:0,pairedError:0,pairedCount:0},
});
export function runSyntheticAmmoniaBenchmark(seed=AMMONIA_EVALUATION_SEED,days=30,strategy:SamplingStrategy='fixed') {
  if(strategy!=='fixed'&&strategy!=='adaptive'&&strategy!=='bounded')throw new RangeError('Unknown sampling strategy');
  if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff||!Number.isSafeInteger(days)||days<1||days>365)throw new RangeError('Invalid synthetic protocol input');
  const random=rng(seed);
  const overall=stats();
  const grouped=Object.fromEntries(families.map(f=>[f,stats()])) as Record<Family,Record<Arm,Stat>>;
  let paired=0, opportunities=0, staleAbstentions=0, missingSensorAbstentions=0;
  let totalSamples=0, earlySamples=0, maxGapHours=0;
  const pointErrors: (number|null)[]=[];
  const sampleHours: number[][]=[];
  for(let day=0;day<days;day++){
    const family=families[day%families.length]!;
    const tankId='fictional-nh3-'+seed+'-'+day;
    const base={ammonia:.25+random()*.65,ph:7.2+random()*.5,temperature:23+random()*3};
    const onset=7+Math.floor(random()*5);
    const truth=Array.from({length:24},(_,h):Point=>{
      const progress=Math.min(1,Math.max(0,(h-onset)/6));
      const swing=Math.sin(h*Math.PI/12);
      return {
        ammonia:base.ammonia+(family==='ammonia_rise'||family==='coupled'?progress*.85:0),
        ph:base.ph+.08*swing+(family==='ph_shift'||family==='coupled'?progress*.65:0),
        temperature:base.temperature+.25*swing+(family==='thermal_shift'||family==='coupled'?progress*4:0),
      };
    });
    let periodic: {point:Point;hour:number}|null=null;
    const hours:number[]=[];
    for(let h=0;h<24;h++){
      opportunities++;
      const actual=truth[h]!;
      const measured={ammonia:Math.max(0,actual.ammonia+(random()-.5)*.06),ph:actual.ph+(random()-.5)*.05,temperature:actual.temperature+(random()-.5)*.14};
      const unavailable=family==='missing_sensor'&&h>=onset&&h<onset+8;
      // Only currently available pH/temperature and the last test may trigger an early sample.
      // The simulated current ammonia value is never used to decide when to sample.
      const early = strategy!=='fixed' && periodic!==null && !unavailable &&
        h-periodic.hour>=3 && (Math.abs(measured.ph-periodic.point.ph)>=.2 ||
        Math.abs(measured.temperature-periodic.point.temperature)>=1.2);
      // A bounded move is permitted only when all remaining gaps can stay <= 7h.
      // The end-of-window boundary is included; no extra samples are invented.
      const earliest = Math.max(0,24-(4-hours.length)*7);
      const due = strategy==='fixed' ? h%period===0 : strategy==='bounded' ?
        h>=hours.length*period || (periodic!==null && h-periodic.hour>=7) : h>=hours.length*period;
      const allowedEarly = early && (strategy!=='bounded'||h>=earliest);
      if(hours.length<4 && (due||allowedEarly)){
        if(hours.length>0)maxGapHours=Math.max(maxGapHours,h-hours[hours.length-1]!);
        if(allowedEarly&&!due)earlySamples++;
        hours.push(h);totalSamples++;
        periodic={point:measured,hour:h};
      }
      if(!periodic)throw Error('Missing periodic initialization');
      const p=periodic, currentTime=at(day,h);
      const output:Partial<Record<Arm,number>>={};
      for(const arm of arms){
        const phLive=arm==='ph_only'||arm==='both';
        const tempLive=arm==='temperature_only'||arm==='both';
        // Missing current sensors are explicitly unavailable; no fabricated values.
        if(!(unavailable&&(phLive||tempLive))){
          const measurement=(id:string,value:number,hour:number)=>({id:tankId+'-'+id+'-'+hour,tankId,sampleSource:'tank' as const,observedAt:at(day,hour),method:'synthetic fixture',confirmed:true,quality:'valid' as const,value});
          const input:AmmoniaInputs={waterContext:'freshwater',
            ammonia:{...measurement('ammonia',p.point.ammonia,p.hour),convention:'mg/L as N (total ammonia)'},
            ph:{...measurement('ph',phLive?measured.ph:p.point.ph,phLive?h:p.hour),unit:'pH'},
            temperature:{...measurement('temperature',tempLive?measured.temperature:p.point.temperature,tempLive?h:p.hour),unit:'°C'}};
          const estimate=estimateAmmoniaSpeciation(input,policy,currentTime);
          if(estimate.kind==='estimate')output[arm]=Math.abs(estimate.unIonizedMgNH3PerL-reference(actual));
          else if(arm==='both'&&estimate.reason==='stale_evidence')staleAbstentions++;
        }else if(arm==='both')missingSensorAbstentions++;
      }
      pointErrors.push(output.both??null);
      const all=arms.every(arm=>output[arm]!==undefined);
      if(all)paired++;
      for(const arm of arms){
        const error=output[arm];
        for(const s of [overall[arm],grouped[family][arm]]){
          if(error===undefined){s.unavailable++;continue;}
          s.available++;s.totalError+=error;
          if(all){s.pairedError+=error;s.pairedCount++;}
        }
      }
    }
    if(hours.length!==4)throw Error('Unequal daily sample budget');
    maxGapHours=Math.max(maxGapHours,24-hours[hours.length-1]!);
    if(strategy==='bounded' && [...hours.slice(1),24].some((h,i)=>h-hours[i]!>7))throw Error('Bounded schedule exceeded gap');
    sampleHours.push(hours);
  }
  const summary=(s:Stat)=>({available:s.available,unavailable:s.unavailable,
    meanAbsoluteErrorMgNH3L:s.available?s.totalError/s.available:null,
    pairedMeanAbsoluteErrorMgNH3L:s.pairedCount?s.pairedError/s.pairedCount:null,pairedCount:s.pairedCount});
  const summarize=(s:Record<Arm,Stat>)=>Object.fromEntries(arms.map(a=>[a,summary(s[a])])) as Record<Arm,ReturnType<typeof summary>>;
  return {revision:SYNTHETIC_AMMONIA_REVISION,mode:'synthetic_fixture' as const,strategy,seed,days,opportunities,paired,staleAbstentions,missingSensorAbstentions,totalSamples,earlySamples,maxGapHours,sampleHours,pointErrors,
    arms:summarize(overall),byFamily:Object.fromEntries(families.map(f=>[f,summarize(grouped[f])])) as Record<Family,ReturnType<typeof summarize>>,
    limitation:'Same-family latent equilibrium; periodic total ammonia is historical, never a current concentration. Conditional error and availability only; not physical chemistry accuracy, toxicity, prediction or care advice.'};
}
