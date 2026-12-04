'use strict';
const {createHash}=require('node:crypto');
const {preflight}=require('./telemetry-preflight.cjs');
const canonical=v=>{if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v&&typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype)return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';throw Error('unsupported replay value');};
const digest=v=>createHash('sha256').update(canonical(v)).digest('hex');
const revision='telemetry-replay-v0.1';
function createReplayReceipt(session){
 try{
  const raw=canonical(session);
  if(Buffer.byteLength(raw)>8*1024*1024)return {kind:'unavailable',reason:'session_too_large'};
  const snapshot=JSON.parse(raw),report=preflight(snapshot);
  if(report.kind!=='preflight')return report;
  return {kind:'replay_receipt',revision,session:snapshot,sessionDigest:digest(snapshot),report,reportDigest:digest(report)};
 }catch{return {kind:'unavailable',reason:'invalid_replay_input'};}
}
function verifyReplayReceipt(receipt){
 try{
  if(receipt?.kind!=='replay_receipt'||receipt.revision!==revision)return false;
  const actual=createReplayReceipt(receipt.session);
  return actual.kind==='replay_receipt'&&actual.sessionDigest===receipt.sessionDigest&&actual.reportDigest===receipt.reportDigest&&digest(receipt.report)===actual.reportDigest;
 }catch{return false;}
}
module.exports={createReplayReceipt,verifyReplayReceipt};
