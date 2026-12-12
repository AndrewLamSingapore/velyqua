import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { previewWaterChange } from '../domain/decisionEngine';
import { sampleTank } from '../domain/sample';
import type { Reading, Tank } from '../domain/types';

const now = '2026-12-11T00:00:00.000Z';
const base = {parameter:'nitrate',unit:'mg/L',value:30,observedAt:'2026-12-10T23:00:00.000Z'};
const fixture = (readings: object[], percentage: number, sourceWaterNitrate: number | null = 5) =>
  ({synthetic_only:true, readings, percentage, sourceWaterNitrate, now});

describe('bounded Python water-change evidence', () => {
  it('matches the owning arithmetic and evidence gates for synthetic records', () => {
    const cases = [
      ...[0,1.25,25,33.3,50,100].flatMap(p=>[0,5,30,100].map(s=>fixture([base],p,s))),
      fixture([],25),
      fixture([{...base,sampleSource:'tap'}],25),
      fixture([base,{...base,value:60,sampleSource:'tap'}],25),
      fixture([base,{...base,value:60}],25),
      fixture([{...base,value:60},base],25),
      fixture([base,{...base}],25),
      fixture([base,{...base,value:-1}],25),
      fixture([{...base,unit:'pH'}],25),
      fixture([{...base,observedAt:'2026-12-12T00:00:00.000Z'}],25),
      fixture([{...base,observedAt:'2026-11-01T00:00:00.000Z'}],25),
      fixture([{...base,observedAt:'invalid'}],25),
      fixture([base,{...base,value:60,observedAt:'2026-12-10T22:00:00.000Z'}],25),
      fixture([base],-1),fixture([base],101),fixture([base],25,-1),fixture([base],25,null),
    ];
    const clock=vi.spyOn(Date,'now').mockReturnValue(Date.parse(now));
    try {
      const expected=cases.map(c=>previewWaterChange({
        ...sampleTank,
        readings:c.readings.map((r,i)=>({...r,id:String(i),method:'synthetic'})) as Reading[],
        sourceWaterNitrate:c.sourceWaterNitrate as Tank['sourceWaterNitrate'],
      },c.percentage));
      const result=spawnSync(process.env.PYTHON||'python3',['-I','-S',resolve('scripts/portable-aquarium.py'),'--preview-fixtures'],
        {input:JSON.stringify(cases),encoding:'utf8',timeout:15000,maxBuffer:1024*1024});
      expect(result.status,result.stderr||String(result.error)).toBe(0);
      expect(JSON.parse(result.stdout)).toEqual(expected);
    } finally {clock.mockRestore();}
  });

  it('rejects an unlabelled batch rather than processing user records',()=>{
    const result=spawnSync(process.env.PYTHON||'python3',['-I','-S',resolve('scripts/portable-aquarium.py'),'--preview-fixtures'],
      {input:JSON.stringify([{...fixture([base],25),synthetic_only:false}]),encoding:'utf8',timeout:15000});
    expect(result.status).toBe(2);
    expect(result.stdout).toBe('');
  });
});
