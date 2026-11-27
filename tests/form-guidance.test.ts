import {it,expect} from 'vitest';
import {workspaceAddress,storageSize,fieldGuidance} from '../src/lib/form-guidance';
const validity={valueMissing:false,typeMismatch:false,patternMismatch:false,tooShort:false,tooLong:false,rangeUnderflow:false,rangeOverflow:false,stepMismatch:false,badInput:false};
it('creates business addresses from ordinary names while retaining separators during typing',()=>{
 expect(workspaceAddress('Nexzek Technologies')).toBe('nexzek-technologies');expect(workspaceAddress('Nexzektechnologies')).toBe('nexzektechnologies');expect(workspaceAddress('École & Sons Ltd.')).toBe('ecole-and-sons-ltd');expect(workspaceAddress('Nexzek ',false)).toBe('nexzek-');expect(workspaceAddress('Nexzek-')).toBe('nexzek');expect(workspaceAddress('A'.repeat(80))).toHaveLength(60);
});
it('shows readable company storage allocations without enormous MB numbers',()=>{expect(storageSize(5368709120)).toBe('5 GB');expect(storageSize(21474836480)).toBe('20 GB');expect(storageSize(80530636800)).toBe('75 GB');expect(storageSize(268435456000)).toBe('250 GB');expect(storageSize(104857600)).toBe('100 MB');expect(storageSize(0)).toBe('0 bytes');});
it('explains how to correct the supplied value and names the field or required confirmation',()=>{
 const field={label:'Workspace address',name:'slug',value:'Nexzek Technologies',type:'text',validity:{...validity,patternMismatch:true}};
 expect(fieldGuidance(field)).toContain('nexzek-technologies');expect(fieldGuidance({...field,label:'Business name',value:'',validity:{...validity,valueMissing:true}})).toContain('Nexzek Technologies');
 expect(fieldGuidance({...field,label:'Business email',type:'email',value:'Adamu',validity:{...validity,typeMismatch:true}})).toContain('adamu@yourbusiness.com');expect(fieldGuidance({...field,label:'Quantity',type:'number',value:'35',max:'30',validity:{...validity,rangeOverflow:true}})).toBe('Enter 30 or less for quantity. You entered 35.');
 expect(fieldGuidance({...field,label:'I physically checked the goods',type:'checkbox',value:'',validity:{...validity,valueMissing:true}})).toContain('Tick “I physically checked the goods”');
});
it('guides incomplete or out-of-range dates without asking for a number',()=>{
 const field={label:'Receipt date',name:'date',value:'',type:'date',validity:{...validity,badInput:true}};expect(fieldGuidance(field)).toBe('Choose a complete day, month and year using the date picker.');expect(fieldGuidance({...field,min:'2026-11-01',validity:{...validity,rangeUnderflow:true}})).toBe('Choose 2026-11-01 or a later date for receipt date.');
});
