import {expect,it} from 'vitest';
import {evaluateFusionBenchmark,type FusionBenchmark} from './fusionBenchmark';
const at=(h:number)=>new Date(Date.UTC(2026,11,2,h)).toISOString();
type W=FusionBenchmark['windows'][number];
const window=(id:string,offset:number,event:boolean):W=>{
 const t=(h:number)=>at(offset+h);
 return {id,tankId:'fixture-tank',startAt:t(0),endAt:t(4),label:{kind:event?'event':'no_event',...(event?{eventAt:t(3)}:{}),availableAt:t(5),reference:'label-'+id,independent:true},
 evidence:[{id:'p',kind:'periodic',tankId:'fixture-tank',observedAt:t(0),availableAt:t(0),rawReference:'periodic-'+id},{id:'c',kind:'continuous',tankId:'fixture-tank',observedAt:t(1),availableAt:t(1),rawReference:'sensor-'+id}],
 baseline:{revision:'periodic-v1',periodicIds:['p'],decisions:[{at:t(1),state:'no_warning',evidenceIds:['p']},{at:t(2),state:event?'warning':'no_warning',evidenceIds:['p']}]},
 fusion:{revision:'fusion-v1',periodicIds:['p'],decisions:[{at:t(1),state:'warning',evidenceIds:['p','c']},{at:t(2),state:'no_warning',evidenceIds:['p','c']}]}};
};
const positive=window('positive',0,true),negative=window('negative',6,false);
const protocol:FusionBenchmark={id:'fixture',mode:'synthetic_fixture',protocolReference:'fictional preregistration',plannedAt:at(-1),baselineRevision:'periodic-v1',fusionRevision:'fusion-v1',windows:[positive,negative]};
const evaluate=(windows:readonly W[]=protocol.windows)=>evaluateFusionBenchmark({...protocol,windows});
it('reports matched warning lead and negative-window false alarms separately',()=>{
 const r=evaluate();if(r.kind!=='report')throw Error(r.reason);
 expect(r.mode).toBe('synthetic_fixture');expect(r.paired).toBe(2);
 expect(r.baseline).toMatchObject({detected:1,quiet:1,falseAlarms:0,meanLeadHours:1});
 expect(r.fusion).toMatchObject({detected:1,falseAlarms:1,meanLeadHours:2});
 expect(r.meanPairedLeadGainHours).toBe(1);
});
it('excludes future evidence, unequal periodic access and unmatched decision times',()=>{
 for(const w of [
 {...positive,evidence:[positive.evidence[0]!,{...positive.evidence[1]!,availableAt:at(2)}]},
 {...positive,baseline:{...positive.baseline,periodicIds:[]}},
 {...positive,fusion:{...positive.fusion,decisions:positive.fusion.decisions.slice(1)}},
 {...positive,baseline:{...positive.baseline,decisions:[{...positive.baseline.decisions[0]!,evidenceIds:['c']},positive.baseline.decisions[1]!]}},
 {...positive,label:{...positive.label,availableAt:at(1)}}
 ]){const r=evaluate([w]);if(r.kind!=='report')throw Error(r.reason);expect(r.paired).toBe(0);expect(r.excluded).toBe(1);expect(r.fusion.sensitivityAmongAssessable).toBeNull();}
});
it('does not count abstention as a correct negative or hide unavailable positives',()=>{
 const unavailable=(w:W):W=>({...w,fusion:{...w.fusion,decisions:w.fusion.decisions.map(d=>({...d,state:'unavailable' as const,evidenceIds:[]}))}});
 const r=evaluate([unavailable(positive),unavailable(negative)]);if(r.kind!=='report')throw Error(r.reason);
 expect(r.fusion).toMatchObject({positiveUnavailable:1,negativeUnavailable:1,quiet:0,missed:0,sensitivityAmongAssessable:null,detectionFractionAllPositive:0});
 expect(r.bothDetected).toBe(0);expect(r.meanPairedLeadGainHours).toBeNull();
});
it('rejects duplicate windows and overlapping same-tank windows',()=>{
 expect(evaluate([positive,positive])).toMatchObject({reason:'duplicate_or_missing_window'});
 expect(evaluate([positive,window('overlap',2,false)])).toMatchObject({reason:'overlapping_tank_windows'});
});
it('counts a matched assessable non-warning event as a miss',()=>{
 const w:W={...positive,fusion:{...positive.fusion,decisions:positive.fusion.decisions.map(d=>({...d,state:'no_warning' as const}))}};
 const r=evaluate([w]);if(r.kind!=='report')throw Error(r.reason);
 expect(r.fusion).toMatchObject({missed:1,detected:0,sensitivityAmongAssessable:0});
});
