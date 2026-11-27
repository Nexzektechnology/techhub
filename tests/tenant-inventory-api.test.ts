import {beforeEach,it,expect,vi} from 'vitest';
import {inventoryCommand,parseUnitLines,unitChoiceFilters} from '../src/lib/tenant-inventory';
const state=vi.hoisted(()=>({identity:vi.fn(),rpc:vi.fn()}));
vi.mock('../src/lib/platform-server',()=>({platformIdentity:state.identity}));
import {GET,POST} from '../src/app/api/tenant/[slug]/inventory/route';
import {GET as choices} from '../src/app/api/tenant/[slug]/inventory/units/route';
import {GET as planning} from '../src/app/api/tenant/[slug]/inventory/planning/route';
const context={params:Promise.resolve({slug:'inventory-company'})},key='11111111-1111-4111-8111-111111111111';
const request=(data:unknown,origin='http://localhost:3000')=>new Request('http://localhost:3000/api/tenant/inventory-company/inventory',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
const receive={product_id:'sku-a',warehouse_id:'warehouse-a',units:[{serial:'SN-01',imei:'001234567890123'}],classification:'received_unbilled',reference:'DELIVERY-01',note:'Counted each physical unit against supplier delivery',verified:true};
beforeEach(()=>{vi.clearAllMocks();state.identity.mockResolvedValue({db:{rpc:state.rpc}});state.rpc.mockImplementation(async(name:string)=>name==='company_context'?{data:{id:'company-a'}}:{data:{id:'recorded'}});});
it('preserves exact identities, uses server company context and rate limits keyed inventory writes',async()=>{
 const response=await POST(request({key,action:'receive',data:receive}),context);expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toBe('private, no-store');expect(state.rpc).toHaveBeenCalledWith('tenant_operation_rate_limit',{p_company:'company-a',p_action:'inventory'});expect(state.rpc).toHaveBeenLastCalledWith('tenant_inventory_command',{p_company:'company-a',p_key:key,p_action:'receive',p_data:{...receive,options:{},bin:'',condition:'new'}});
});
it('rejects hostile origins, company overrides, unverified receiving and unconfirmed purchase evidence',async()=>{
 expect((await POST(request({},'https://hostile.example'),context)).status).toBe(400);expect(state.identity).not.toHaveBeenCalled();
 for(const data of [{...receive,company_id:'other'},{...receive,verified:false},{...receive,acquisition_cost_kobo:200},{...receive,units:[{imei:123456789012345}]}])expect((await POST(request({key,action:'receive',data}),context)).status).toBe(400);expect(state.rpc).not.toHaveBeenCalled();
});
it('scopes identity queries and private history filters without trusting a browser company ID',async()=>{
 const response=await GET(new Request(`http://localhost:3000/api/tenant/inventory-company/inventory?warehouse=w&product=p&unit=${key}&history_page=2&state=sold`),context);expect(response.status).toBe(200);expect(state.rpc).toHaveBeenLastCalledWith('tenant_inventory_snapshot',{p_company:'company-a',p_warehouse:'w',p_product:'p',p_query:'',p_state:'sold',p_page:1,p_unit:key,p_history_page:2});
 const result=await choices(new Request('http://localhost:3000/api/tenant/inventory-company/inventory/units?product=p&warehouse=w&options=%7B%22Colour%22%3A%22Blue%22%7D&page=2'),context);expect(result.status).toBe(200);expect(state.rpc).toHaveBeenLastCalledWith('tenant_inventory_choices',{p_company:'company-a',p_product:'p',p_warehouse:'w',p_query:'',p_page:2,p_options:{Colour:'Blue'}});
 state.rpc.mockResolvedValue({error:{message:'Forbidden'}});expect((await GET(new Request('http://localhost:3000/api/tenant/inventory-company/inventory'),context)).status).toBe(403);
});
it('parses scanned columns without numeric coercion and rejects duplicates, controls and malformed variant filters',()=>{
 expect(parseUnitLines('\t001234567890123\r\nSERIAL-2\t001234567890124','both')).toEqual([{imei:'001234567890123'},{serial:'SERIAL-2',imei:'001234567890124'}]);
 expect(()=>parseUnitLines('Serial-1\nserial-1','serial')).toThrow('duplicate');expect(()=>parseUnitLines('abc\u0000def','serial')).toThrow();expect(()=>parseUnitLines('00123456789012','imei')).toThrow();expect(()=>parseUnitLines(Array.from({length:201},(_,i)=>`SERIAL-${i}`).join('\n'),'serial')).toThrow('200');
 expect(unitChoiceFilters.safeParse({product:'p',warehouse:'w',options:'[]'}).success).toBe(false);expect(inventoryCommand.safeParse({key,action:'metadata',data:{unit_id:key,reference:'CORRECTED-001',note:'Verified purchase evidence withdrawn',acquisition_cost_kobo:null,cost_confirmed:true}}).success).toBe(true);
});
it('resolves read-only planning scope on the server and validates pagination before querying report data',async()=>{
 const response=await planning(new Request('http://localhost:3000/api/tenant/inventory-company/inventory/planning?warehouse=w&product=p&q=Rice&page=2&company_id=hostile'),context);expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toBe('private, no-store');expect(state.rpc).toHaveBeenLastCalledWith('tenant_inventory_planning',{p_company:'company-a',p_warehouse:'w',p_product:'p',p_query:'Rice',p_page:2});
 vi.clearAllMocks();expect((await planning(new Request('http://localhost:3000/api/tenant/inventory-company/inventory/planning?page=-1'),context)).status).toBe(400);expect(state.rpc).not.toHaveBeenCalled();
});
