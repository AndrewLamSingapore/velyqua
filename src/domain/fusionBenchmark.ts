/** Offline matched-window benchmark; not a forecasting model or care rule. */
export const BENCHMARK_REVISION='fusion-matched-window-v0.1.0';
type Evidence={id:string;kind:'periodic'|'continuous';availableAt:string;observedAt:string;tankId:string;rawReference:string};
type Decision={at:string;state:'warning'|'no_warning'|'unavailable';evidenceIds:readonly string[]};
type Arm={revision:string;periodicIds:readonly string[];decisions:readonly Decision[]};
type Window={
 id:string;tankId:string;startAt:string;endAt:string;
 label:{kind:'event'|'no_event'|'indeterminate';eventAt?:string;availableAt:string;reference:string;independent:boolean};
 evidence:readonly Evidence[];baseline:Arm;fusion:Arm;
};
export type FusionBenchmark={id:string;mode:'synthetic_fixture'|'physical_evidence_asserted';protocolReference:string;plannedAt:string;
 baselineRevision:string;fusionRevision:string;windows:readonly Window[]};
const nonempty=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const time=(v:unknown)=>{if(typeof v!=='string')return NaN;const t=Date.parse(v);return Number.isFinite(t)&&new Date(t).toISOString()===v?t:NaN;};
const unique=(xs:readonly string[])=>new Set(xs).size===xs.length;
type Outcome={state:'detected'|'missed'|'false_alarm'|'quiet'|'unavailable';firstWarningAt:string|null;leadHours:number|null};
type Accepted={id:string;kind:'paired';label:'event'|'no_event';baseline:Outcome;fusion:Outcome;incrementalLeadHours:number|null};
type Excluded={id:string;kind:'excluded';reason:string};
type Row=Accepted|Excluded;
function score(arm:Arm,label:'event'|'no_event',eventAt:number):Outcome{
 const decisions=arm.decisions.filter(d=>label==='no_event'||time(d.at)<=eventAt);
 const first=decisions.find(d=>d.state==='warning');
 if(first)return {state:label==='event'?'detected':'false_alarm',firstWarningAt:first.at,leadHours:label==='event'?(eventAt-time(first.at))/3600000:null};
 // No warning is not a negative result if the planned decision stream has gaps or abstains.
 if(!decisions.length||decisions.some(d=>d.state==='unavailable'))return {state:'unavailable',firstWarningAt:null,leadHours:null};
 return {state:label==='event'?'missed':'quiet',firstWarningAt:null,leadHours:null};
}
export function evaluateFusionBenchmark(input:FusionBenchmark){
 const reject=(reason:string)=>({kind:'unavailable' as const,revision:BENCHMARK_REVISION,reason});
 if(!input||!nonempty(input.id)||!nonempty(input.protocolReference)||!nonempty(input.baselineRevision)||!nonempty(input.fusionRevision)||
 !['synthetic_fixture','physical_evidence_asserted'].includes(input.mode)||!Array.isArray(input.windows)||!Number.isFinite(time(input.plannedAt)))return reject('invalid_protocol');
 if(input.windows.some(w=>!w||!nonempty(w.id))||!unique(input.windows.map(w=>w.id)))return reject('duplicate_or_missing_window');
 // Overlap for the same tank would count the same observation time twice.
 const ordered=[...input.windows].filter(w=>Number.isFinite(time(w.startAt))&&Number.isFinite(time(w.endAt))).sort((a,b)=>time(a.startAt)-time(b.startAt));
 const latestEnd=new Map<string,number>();
 for(const w of ordered){if((latestEnd.get(w.tankId)??-Infinity)>=time(w.startAt))return reject('overlapping_tank_windows');latestEnd.set(w.tankId,time(w.endAt));}
 const rows:Row[]=input.windows.map((w:Window)=>{
  const exclude=(reason:string):Excluded=>({id:w.id,kind:'excluded',reason});
  const start=time(w.startAt),end=time(w.endAt),label=w.label;
  if(!nonempty(w.tankId)||!Number.isFinite(start)||!Number.isFinite(end)||start>=end||time(input.plannedAt)>start)return exclude('invalid_window');
  if(!label||!['event','no_event'].includes(label.kind)||label.independent!==true||!nonempty(label.reference))return exclude('unqualified_label');
  const eventAt=label.kind==='event'?time(label.eventAt):NaN;
  // Labels must be withheld until after the evaluation window; this is an asserted chronology, not proof.
  if(!(time(label.availableAt)>end)||(label.kind==='event'&&(!Number.isFinite(eventAt)||eventAt<start||eventAt>end))||
    (label.kind==='no_event'&&label.eventAt!==undefined))return exclude('invalid_label_time');
  if(!Array.isArray(w.evidence)||w.evidence.some((e:Evidence)=>!e||!nonempty(e.id)||!nonempty(e.rawReference)||e.rawReference===label.reference||
    e.tankId!==w.tankId||!['periodic','continuous'].includes(e.kind)||!Number.isFinite(time(e.observedAt))||
    !Number.isFinite(time(e.availableAt))||time(e.observedAt)>time(e.availableAt)||time(e.availableAt)>end)||
    !unique(w.evidence.map((e:Evidence)=>e.id)))return exclude('invalid_evidence');
  const evidence=new Map<string,Evidence>(w.evidence.map((e:Evidence)=>[e.id,e] as const));
  const periodic=w.evidence.filter((e:Evidence)=>e.kind==='periodic').map((e:Evidence)=>e.id).sort();
  const validArm=(arm:Arm,baseline:boolean)=>{
   if(!arm||arm.revision!==(baseline?input.baselineRevision:input.fusionRevision)||!Array.isArray(arm.periodicIds)||
    JSON.stringify([...arm.periodicIds].sort())!==JSON.stringify(periodic)||!Array.isArray(arm.decisions)||!arm.decisions.length)return false;
   let prev=-Infinity;
   for(const d of arm.decisions){
    if(!d||!['warning','no_warning','unavailable'].includes(d.state)||!Array.isArray(d.evidenceIds)||!unique(d.evidenceIds))return false;
    const at=time(d.at);if(!Number.isFinite(at)||at<start||at>end||at<=prev)return false;prev=at;
    if(d.state!=='unavailable'&&!d.evidenceIds.length)return false;
    for(const id of d.evidenceIds){const e=evidence.get(id);if(!e||time(e.availableAt)>at||(baseline&&e.kind!=='periodic'))return false;}
   }return true;
  };
  if(!validArm(w.baseline,true)||!validArm(w.fusion,false))return exclude('invalid_arm_or_future_evidence');
  // Compare identical decision opportunities; do not reward a weakened or missing baseline stream.
  if(JSON.stringify(w.baseline.decisions.map((d:Decision)=>d.at))!==JSON.stringify(w.fusion.decisions.map((d:Decision)=>d.at)))return exclude('unmatched_decision_schedule');
  const kind=label.kind as 'event'|'no_event';
  const baseline=score(w.baseline,kind,eventAt),fusion=score(w.fusion,kind,eventAt);
  return {id:w.id,kind:'paired',label:kind,baseline,fusion,incrementalLeadHours:baseline.leadHours!==null&&fusion.leadHours!==null?fusion.leadHours-baseline.leadHours:null};
 });
 const paired=rows.filter((r):r is Accepted=>r.kind==='paired');
 const positive=paired.filter(r=>r.label==='event'),negative=paired.filter(r=>r.label==='no_event');
 const mean=(xs:number[])=>xs.length?xs.reduce((s,x)=>s+x/xs.length,0):null;
 const median=(xs:number[])=>{if(!xs.length)return null;const a=[...xs].sort((x,y)=>x-y);return (a[Math.floor((a.length-1)/2)]!+a[Math.floor(a.length/2)]!)/2;};
 const summarize=(key:'baseline'|'fusion')=>{
  const count=(rs:Accepted[],state:Outcome['state'])=>rs.filter(r=>r[key].state===state).length;
  const detected=count(positive,'detected'),missed=count(positive,'missed'),falseAlarms=count(negative,'false_alarm'),quiet=count(negative,'quiet');
  const lead=positive.flatMap(r=>r[key].leadHours===null?[]:[r[key].leadHours!]);
  return {detected,missed,falseAlarms,quiet,positiveUnavailable:count(positive,'unavailable'),negativeUnavailable:count(negative,'unavailable'),
   sensitivityAmongAssessable:detected+missed?detected/(detected+missed):null,
   falseAlarmFractionAmongAssessable:falseAlarms+quiet?falseAlarms/(falseAlarms+quiet):null,
   detectionFractionAllPositive:positive.length?detected/positive.length:null,
   meanLeadHours:mean(lead),medianLeadHours:median(lead)};
 };
 const gains=paired.flatMap(r=>r.incrementalLeadHours===null?[]:[r.incrementalLeadHours]);
 return {kind:'report' as const,revision:BENCHMARK_REVISION,id:input.id,mode:input.mode,protocolReference:input.protocolReference,
 baselineRevision:input.baselineRevision,fusionRevision:input.fusionRevision,submitted:rows.length,paired:paired.length,excluded:rows.length-paired.length,
 positiveWindows:positive.length,negativeWindows:negative.length,rows,baseline:summarize('baseline'),fusion:summarize('fusion'),
 bothDetected:gains.length,meanPairedLeadGainHours:mean(gains),medianPairedLeadGainHours:median(gains),
 limitation:'Matched-window scoring of supplied decisions only. Evidence availability, independence, completeness, prospective execution and identical periodic access are assertions requiring external verification. No validated predictive performance or care advice.'};
}
