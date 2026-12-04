'use strict';
// Offline structural admission only. Never convert synthetic commissioning output into physical data.
const units={temperature:'°C',ph:'pH',conductivity:'µS/cm'};
const txt=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=256;
const utc=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const keys=new Set(['schema_version','tank_id','sensor_id','observed_at','parameter','value','unit','quality','calibration_id','source','notes']);
function preflight({mode,plannedAt,receivedAt,tankId,inventory,records}={}){
 const fail=reason=>({kind:'unavailable',reason});
 if(!['synthetic_fixture','physical_records_asserted'].includes(mode)||!utc(plannedAt)||!utc(receivedAt)||plannedAt>receivedAt||!txt(tankId)||!Array.isArray(inventory)||inventory.length>32||!Array.isArray(records)||records.length>10000)return fail('invalid_session');
 const sensors=new Map();
 for(const i of inventory){
  if(!i||!txt(i.sensorId)||sensors.has(i.sensorId)||!Object.hasOwn(units,i.parameter)||!txt(i.model)||!txt(i.calibrationId)||!txt(i.referenceRecord)||!utc(i.calibratedAt)||!utc(i.validUntil)||i.calibratedAt>i.validUntil||!Number.isFinite(i.min)||!Number.isFinite(i.max)||i.min>=i.max)return fail('invalid_inventory');
  sensors.set(i.sensorId,i);
 }
 const last=new Map(),rows=[];
 for(let n=0;n<records.length;n++){
  const r=records[n],excluded=reason=>rows.push({index:n,kind:'excluded',reason});
  if(!r||typeof r!=='object'||Array.isArray(r)){excluded('invalid_record');continue;}
  if(r.synthetic===true||r.device_id==='firebeetle2-s3'&&Object.hasOwn(r,'uptime_ms')){excluded('commissioning_not_measurement');continue;}
  if(Object.keys(r).some(k=>!keys.has(k))||r.schema_version!=='prototype-v0.1'||r.tank_id!==tankId||!txt(r.sensor_id)||!utc(r.observed_at)||!Object.hasOwn(units,r.parameter)||r.unit!==units[r.parameter]||!Number.isFinite(r.value)||!['good','suspect','bad','unknown'].includes(r.quality)||(r.notes!==undefined&&r.notes!==null&&typeof r.notes!=='string')){excluded('invalid_telemetry_contract');continue;}
  if(r.source!==(mode==='synthetic_fixture'?'replay':'prototype_sensor')||r.quality!=='good'){excluded('source_or_quality_unqualified');continue;}
  if(r.observed_at<plannedAt||r.observed_at>receivedAt){excluded('outside_session');continue;}
  const i=sensors.get(r.sensor_id);
  if(!i||i.parameter!==r.parameter||r.calibration_id!==i.calibrationId||r.observed_at<i.calibratedAt||r.observed_at>i.validUntil||r.value<i.min||r.value>i.max){excluded('inventory_or_calibration_unqualified');continue;}
  if(last.has(r.sensor_id)&&r.observed_at<=last.get(r.sensor_id)){excluded('duplicate_or_nonascending');continue;}
  last.set(r.sensor_id,r.observed_at);rows.push({index:n,kind:'qualified_assertion',parameter:r.parameter});
 }
 const qualified=rows.filter(r=>r.kind==='qualified_assertion');
 const counts=Object.fromEntries(Object.keys(units).map(k=>[k,qualified.filter(r=>r.parameter===k).length]));
 return {kind:'preflight',revision:'prototype-telemetry-preflight-v0.1',mode,submitted:records.length,qualified:qualified.length,counts,missingParameters:Object.keys(units).filter(k=>counts[k]===0),rows,limitation:'Structural assertions only, not verified calibration, source identity, sampling completeness or physical performance.'};
}
module.exports={preflight};
