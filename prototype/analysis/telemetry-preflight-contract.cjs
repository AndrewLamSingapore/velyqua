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
