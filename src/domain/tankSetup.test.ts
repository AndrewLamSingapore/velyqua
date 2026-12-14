import { describe, expect, it } from 'vitest';
import { createEmptyCustomerTank, updateTankDetails } from './tankSetup';
import { createSampleTank } from './sample';
import { evaluateTank } from './decisionEngine';

describe('independent customer aquarium', () => {
  it('starts with no founder observations, inventory, location or measurements', () => {
    const first = createEmptyCustomerTank();
    expect(first).toEqual({id:'velyqua-founding-tank', name:'My aquarium', profile:'unknown', volumeLitres:null, readings:[], activities:[]});
    expect(evaluateTank(first).state).toBe('more_information_needed');
    expect(createEmptyCustomerTank().readings).not.toBe(first.readings);
  });
  it('preserves the record identity, history and existing volume basis on unrelated edits', () => {
    const original = createSampleTank();
    const edited = updateTankDetails(original, 'My tank', 'shrimp', String(original.volumeLitres));
    expect(edited).toMatchObject({ id: original.id, name:'My tank', profile:'shrimp', activities:original.activities, livestock:original.livestock, volumeBasis:original.volumeBasis });
    expect(updateTankDetails(original,'My tank','unknown','').volumeLitres).toBeNull();
    expect(updateTankDetails(original,'My tank','community','50').volumeBasis).toBe('estimated_working_volume');
  });
  it('rejects invented or invalid values', () => {
    for (const input of ['0','-1','NaN','Infinity','0x10','1e2']) {
      expect(() => updateTankDetails(createEmptyCustomerTank(),'My tank','unknown',input)).toThrow();
    }
  });
});
