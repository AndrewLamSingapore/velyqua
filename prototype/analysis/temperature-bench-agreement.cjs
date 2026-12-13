'use strict';
// Offline bench agreement only. No sensor admission, calibration, or animal safety verdict.
const {createReplayReceipt}=require('./telemetry-replay.cjs');
const {readFileSync,statSync}=require('node:fs');
const utc=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const id=v=>typeof v==='string'&&v.length>0&&v.length<=256&&v.trim()===v;
const fail=reason=>({kind:'unavailable',reason});
const revision='temperature-bench-agreement-v0.1';
function evaluateTemperatureBench(input){
 if(!input||typeof input!=='object')return fail('invalid_input');
 const {session,plan,pairs}=input;
 const receipt=createReplayReceipt(session);
 if(receipt.kind!=='replay_receipt')return fail('invalid_telemetry_session');
 if(!plan||!id(plan.sensorId)||!id(plan.referenceInstrumentId)||plan.sensorId===plan.referenceInstrumentId||
    !id(plan.referenceCalibrationId)||!utc(plan.lockedAt)||plan.lockedAt>session.plannedAt||
    !Number.isSafeInteger(plan.expectedPairs)||plan.expectedPairs<1||plan.expectedPairs>10000||
    !Number.isSafeInteger(plan.maxSkewMs)||plan.maxSkewMs<0||
    !Number.isFinite(plan.referenceUncertaintyC)||plan.referenceUncertaintyC<0||
    !Array.isArray(pairs)||pairs.length>plan.expectedPairs)return fail('invalid_plan');
 const sensor=session.inventory.find(i=>i.sensorId===plan.sensorId&&i.parameter==='temperature');
 if(!sensor)return fail('temperature_sensor_not_inventoried');
 const seenSlots=new Set(),seenIndices=new Set(),seenRefs=new Set(),seenRaw=new Set();
 for(const p of pairs){
  if(!p||!Number.isSafeInteger(p.slot)||p.slot<1||p.slot>plan.expectedPairs||seenSlots.has(p.slot))return fail('invalid_or_duplicate_slot');
  seenSlots.add(p.slot);
  if(p.sensorIndex!==null){
   if(!Number.isSafeInteger(p.sensorIndex)||p.sensorIndex<0||p.sensorIndex>=session.records.length||seenIndices.has(p.sensorIndex))return fail('invalid_or_duplicate_sensor_index');
   seenIndices.add(p.sensorIndex);
  }
  if(p.reference!==null){
   const r=p.reference;
   if(!r||!id(r.id)||!id(r.rawRecord)||seenRefs.has(r.id)||seenRaw.has(r.rawRecord))return fail('invalid_or_reused_reference');
   seenRefs.add(r.id);seenRaw.add(r.rawRecord);
  }
 }
 const bySlot=new Map(pairs.map(p=>[p.slot,p])),rows=[];
 for(let slot=1;slot<=plan.expectedPairs;slot++){
  const p=bySlot.get(slot);
  const exclude=reason=>rows.push({slot,kind:'excluded',reason});
  if(!p||p.sensorIndex===null||p.reference===null){exclude('missing_pair');continue;}
  const row=receipt.report.rows[p.sensorIndex],s=session.records[p.sensorIndex],r=p.reference;
  if(row?.kind!=='qualified_assertion'||s.sensor_id!==plan.sensorId||s.parameter!=='temperature'){exclude('sensor_unqualified');continue;}
  if(r.instrumentId!==plan.referenceInstrumentId||r.calibrationId!==plan.referenceCalibrationId||
     r.source!==(session.mode==='synthetic_fixture'?'replay':'independent_reference_asserted')||
     r.quality!=='good'||r.unit!=='°C'||!Number.isFinite(r.value)||
     !utc(r.observedAt)||r.observedAt<session.plannedAt||r.observedAt>session.receivedAt||
     r.rawRecord===sensor.referenceRecord){exclude('reference_unqualified');continue;}
  const skewMs=Math.abs(Date.parse(s.observed_at)-Date.parse(r.observedAt));
  if(skewMs>plan.maxSkewMs){exclude('reference_misaligned');continue;}
  const errorC=s.value-r.value;
  if(!Number.isFinite(errorC)||!Number.isFinite(errorC*errorC)){exclude('arithmetic_unavailable');continue;}
  rows.push({slot,kind:'paired_assertion',sensorIndex:p.sensorIndex,referenceId:r.id,observedAt:s.observed_at,skewMs,errorC});
 }
 const accepted=rows.filter(r=>r.kind==='paired_assertion').sort((a,b)=>a.observedAt.localeCompare(b.observedAt));
 const n=accepted.length;
 const metrics=n?{
  biasC:accepted.reduce((v,r)=>v+r.errorC/n,0),
  maeC:accepted.reduce((v,r)=>v+Math.abs(r.errorC)/n,0),
  rmseC:Math.sqrt(accepted.reduce((v,r)=>v+r.errorC*r.errorC/n,0)),
  maxAbsErrorC:accepted.reduce((v,r)=>Math.max(v,Math.abs(r.errorC)),0),
  firstToLastResidualChangeC:n>1?accepted[n-1].errorC-accepted[0].errorC:null
 }:null;
 if(metrics&&Object.values(metrics).some(v=>v!==null&&!Number.isFinite(v)))return fail('arithmetic_unavailable');
 const unpairedQualifiedSensorIndices=receipt.report.rows.filter(r=>r.kind==='qualified_assertion'&&session.records[r.index].sensor_id===plan.sensorId&&!accepted.some(a=>a.sensorIndex===r.index)).map(r=>r.index);
 return {kind:'bench_agreement',revision,mode:session.mode,telemetrySessionDigest:receipt.sessionDigest,telemetryReportDigest:receipt.reportDigest,expectedPairs:plan.expectedPairs,eligiblePairs:n,excludedPairs:plan.expectedPairs-n,unpairedQualifiedSensorIndices,referenceUncertaintyC:plan.referenceUncertaintyC,metrics,rows,admission:'not_evaluated',limitation:'Structural and provenance assertions only; no verification of actual hardware, independent reference, prior plan lock, reference uncertainty, sampling completeness or acceptance thresholds. Residual change is not a drift rate. No physical, safety, prediction or welfare claim.'};
}
module.exports={evaluateTemperatureBench};
if(require.main===module){
 try{
  if(process.argv.length!==3||statSync(process.argv[2]).size>8*1024*1024)throw Error('invalid input file');
  const result=evaluateTemperatureBench(JSON.parse(readFileSync(process.argv[2],'utf8')));
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
  if(result.kind!=='bench_agreement')process.exitCode=2;
 }catch{process.stderr.write('Provide one valid local JSON input file (maximum 8 MiB).\n');process.exitCode=2;}
}
