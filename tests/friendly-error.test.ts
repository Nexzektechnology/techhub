import {it,expect} from 'vitest';
import {z} from 'zod';
import {friendlyError} from '../src/lib/friendly-error';
function error(schema:z.ZodType,value:unknown){const parsed=schema.safeParse(value);if(parsed.success)throw Error('Expected invalid fixture');return friendlyError(parsed.error);}
it('explains quantities, money, selections and physical confirmation without schema dumps',()=>{
 expect(error(z.object({quantity:z.number().int().min(1)}),{quantity:0})).toBe('Enter 1 or more for quantity.');expect(error(z.object({quantity:z.number().int()}),{quantity:1.5})).toBe('Use a whole number for quantity, for example 1.');expect(error(z.object({amount_kobo:z.number().max(10000)}),{amount_kobo:12000})).toBe('Enter ₦100.00 or less for amount.');expect(error(z.object({unit_ids:z.array(z.uuid()).min(1)}),{unit_ids:[]})).toBe('Choose at least 1 unit.');expect(error(z.object({verified:z.literal(true)}),{verified:false})).toBe('Confirm that you physically checked the goods before continuing.');
});
it('keeps specific business instructions and offers plain access recovery without changing server status semantics',()=>{
 expect(error(z.string().min(2,'Enter your business name, for example Nexzek Technologies.'),'')).toBe('Enter your business name, for example Nexzek Technologies.');expect(friendlyError(new Error('Forbidden'))).toContain('company administrator');expect(friendlyError(new Error('Connection interrupted. Retry this reference.'))).toBe('Connection interrupted. Retry this reference.');
});
