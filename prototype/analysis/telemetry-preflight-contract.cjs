const test=require('node:test');const assert=require('node:assert/strict');const {preflight}=require('./telemetry-preflight.cjs');
const t=h=>new Date(Date.UTC(2026,11,2,h)).toISOString();
const inventory=[{sensorId:'t',parameter:'temperature',model:'fictional probe',calibrationId:'cal-t',referenceRecord:'fixture',calibratedAt:t(0),validUntil:t(4),min:0,max:40}];
const r={schema_version:'prototype-v0.1',tank_id:'fixture',sensor_id:'t',observed_at:t(1),parameter:'temperature',value:25,unit:'°C',quality:'good',source:'replay',calibration_id:'cal-t'};
const run=(records,extra={})=>preflight({mode:'synthetic_fixture',plannedAt:t(0),receivedAt:t(3),tankId:'fixture',inventory,records,...extra});
test('synthetic commissioning output cannot enter measurement contract',()=>{const x=run([{synthetic:true,device_id:'firebeetle2-s3',uptime_ms:1000,temperature_c:25},r]);assert.equal(x.qualified,1);assert.equal(x.rows[0].reason,'commissioning_not_measurement');assert.deepEqual(x.missingParameters,['ph','conductivity']);});
test('wrong unit, missing calibration, future, poor quality and duplicate are excluded',()=>{const x=run([r,{...r,unit:'F'},{...r,calibration_id:null},{...r,observed_at:t(4)},{...r,quality:'suspect'},r]);assert.equal(x.qualified,1);assert.equal(x.rows.filter(x=>x.kind==='excluded').length,5);});
test('replay does not qualify as asserted physical measurement',()=>{assert.equal(run([r],{mode:'physical_records_asserted'}).qualified,0);assert.equal(run([{...r,source:'prototype_sensor'}],{mode:'physical_records_asserted'}).qualified,1);});

const {createReplayReceipt,verifyReplayReceipt}=require('./telemetry-replay.cjs');
const session={mode:'synthetic_fixture',plannedAt:t(0),receivedAt:t(3),tankId:'fixture',inventory,records:[r,{...r,observed_at:t(4)}]};
test('offline receipt preserves original records, exclusions and deterministic result',()=>{
 const receipt=createReplayReceipt(session);
 assert.equal(receipt.kind,'replay_receipt');assert.equal(receipt.report.qualified,1);assert.equal(receipt.session.records.length,2);
 assert.equal(verifyReplayReceipt(JSON.parse(JSON.stringify(receipt))),true);
 assert.deepEqual(createReplayReceipt(session),receipt);
 assert.equal(verifyReplayReceipt({...receipt,session:{...session,records:[{...r,value:26}]}}),false);
 assert.equal(verifyReplayReceipt({...receipt,report:{...receipt.report,qualified:2}}),false);
});
test('a synthetic replay cannot be relabeled physical without a different receipt',()=>{
 const receipt=createReplayReceipt(session);
 assert.equal(verifyReplayReceipt({...receipt,session:{...session,mode:'physical_records_asserted'}}),false);
 assert.equal(createReplayReceipt({...session,mode:'physical_records_asserted'}).report.qualified,0);
});


const {evaluateTemperatureBench}=require('./temperature-bench-agreement.cjs');
const bench=()=>({session:{...session,records:[r,{...r,observed_at:t(2),value:27}]},plan:{sensorId:'t',referenceInstrumentId:'ref',referenceCalibrationId:'ref-cal',lockedAt:t(0),expectedPairs:3,maxSkewMs:1000,referenceUncertaintyC:0.1},pairs:[{slot:1,sensorIndex:0,reference:{id:'ref1',rawRecord:'raw1',instrumentId:'ref',calibrationId:'ref-cal',source:'replay',quality:'good',unit:'°C',value:24.5,observedAt:t(1)}},{slot:2,sensorIndex:1,reference:{id:'ref2',rawRecord:'raw2',instrumentId:'ref',calibrationId:'ref-cal',source:'replay',quality:'good',unit:'°C',value:27.5,observedAt:t(2)}}]});
test('temperature agreement preserves missing denominator and signed error; no admission verdict',()=>{
 const x=evaluateTemperatureBench(bench());assert.equal(x.kind,'bench_agreement');assert.equal(x.mode,'synthetic_fixture');assert.equal(x.eligiblePairs,2);assert.equal(x.excludedPairs,1);assert.equal(x.metrics.biasC,0);assert.equal(x.metrics.maeC,0.5);assert.equal(x.metrics.rmseC,0.5);assert.equal(x.metrics.maxAbsErrorC,0.5);assert.equal(x.metrics.firstToLastResidualChangeC,-1);assert.equal(x.admission,'not_evaluated');assert.equal(x.rows[2].reason,'missing_pair');
});
test('temperature agreement rejects duplicate slots, reused sensor/reference and retroactive plan',()=>{
 const b=bench();b.pairs[1].slot=1;assert.equal(evaluateTemperatureBench(b).reason,'invalid_or_duplicate_slot');
 const c=bench();c.pairs[1].sensorIndex=0;assert.equal(evaluateTemperatureBench(c).reason,'invalid_or_duplicate_sensor_index');
 const d=bench();d.pairs[1].reference.rawRecord='raw1';assert.equal(evaluateTemperatureBench(d).reason,'invalid_or_reused_reference');
 const e=bench();e.plan.lockedAt=t(1);assert.equal(evaluateTemperatureBench(e).reason,'invalid_plan');
});
test('temperature agreement excludes stale or wrong-mode reference and reports zero eligible without metrics',()=>{
 const b=bench();b.pairs[0].reference.observedAt=t(2);b.pairs[1].reference.source='independent_reference_asserted';const x=evaluateTemperatureBench(b);assert.equal(x.eligiblePairs,0);assert.equal(x.metrics,null);assert.deepEqual(x.unpairedQualifiedSensorIndices,[0,1]);assert.equal(x.rows[0].reason,'reference_misaligned');assert.equal(x.rows[1].reason,'reference_unqualified');
});
test('temperature agreement cannot use replay observations as asserted physical evidence',()=>{
 const b=bench();b.session.mode='physical_records_asserted';const x=evaluateTemperatureBench(b);assert.equal(x.eligiblePairs,0);assert.equal(x.rows[0].reason,'sensor_unqualified');
});
