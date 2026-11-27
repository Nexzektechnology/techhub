import {beforeAll,afterAll,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import type {PGlite} from '@electric-sql/pglite';
import {tenantDatabase,actors,identity,value,company} from './helpers/tenant-db';
let db:PGlite,cid:string,wid:string,other:string,product:string,category:string,first:string;
const cmd=(action:string,data:unknown,key=randomUUID(),who=actors.a)=>identity(db,who,()=>value<Record<string,unknown>>(db,'select tenant_inventory_command($1,$2,$3,$4) v',[cid,key,action,data]));
const commerce=(action:string,data:unknown)=>identity(db,actors.a,()=>value<{id:string}>(db,'select tenant_commerce_command($1,$2,$3) v',[cid,action,data]));
const publish=(active:boolean)=>commerce('product',{id:product,name:'Device',slug:'device',category_id:category,price_kobo:10000,image:'/window.svg',active,options:{}});
const stock=()=>value<number>(db,'select on_hand v from tenant_inventory where company_id=$1 and warehouse_id=$2 and product_id=$3',[cid,wid,product]);
const receipt=(serial:string)=>({product_id:product,warehouse_id:wid,units:[{serial}],reference:'VERIFIED-INVENTORY-'+serial,note:'Physically inspected and verified identified unit',verified:true});
beforeAll(async()=>{
 db=await tenantDatabase();cid=await company(db,'a','identified-inventory');const branch=(await commerce('branch',{name:'Lagos'})).id;wid=(await commerce('warehouse',{name:'Primary',branch_id:branch})).id;other=(await commerce('warehouse',{name:'Private',branch_id:branch})).id;category=(await commerce('category',{name:'Devices'})).id;product=(await commerce('product',{name:'Device',slug:'device',category_id:category,price_kobo:10000,image:'/window.svg',active:true,options:{}})).id;
 await db.query('update products set cost_kobo=6000 where company_id=$1 and id=$2',[cid,product]);await commerce('stock',{warehouse_id:wid,product_id:product,delta:2,classification:'opening',reason:'Verified original physical stock'});
 await identity(db,actors.a,()=>db.query("select company_set_member($1,'staff@tenant.example','supervisor',true)",[cid]));const role=(await commerce('role',{name:'Scoped inventory officer',permissions:['inventory.read','inventory.adjust']})).id;await commerce('binding',{user_id:actors.staff,role_id:role,scope:'warehouse',warehouse_id:wid});
});
afterAll(async()=>db?.close());
it('commissions every existing unit without increasing stock and requires a reconciled unpublished product',async()=>{
 await cmd('configure',{product_id:product,safety_stock:1,maximum_stock:10,lead_time_days:7,warranty_days:365});
 const activation={product_id:product,verified:true,note:'Complete stock count reconciled against every identified unit'};await expect(cmd('activate',activation)).rejects.toThrow('Temporarily unpublish');await publish(false);
 const firstResult=await cmd('enroll',{...receipt('SN-001'),units:[{serial:'SN-001',imei:'001234567890123'}],acquisition_cost_kobo:7000,cost_confirmed:true});first=(firstResult.unit_ids as string[])[0];expect(await stock()).toBe(2);
 await expect(cmd('activate',activation)).rejects.toThrow('Serial unit totals');expect(await value(db,"select mode v from tenant_tracking_products where company_id=$1 and product_id=$2",[cid,product])).toBe('none');
 await cmd('enroll',receipt('SN-002'));const key=randomUUID();await cmd('activate',activation,key);await cmd('activate',activation,key);expect(await stock()).toBe(2);expect(await value(db,'select active v from products where company_id=$1 and id=$2',[cid,product])).toBe(false);await publish(true);
});
it('receives new identified goods once with an exact movement/journal and keeps cost references separate',async()=>{
 const key=randomUUID(),data={...receipt('SN-003'),classification:'received_unbilled',acquisition_cost_kobo:7500,cost_confirmed:true};const first=await cmd('receive',data,key);expect(await cmd('receive',data,key)).toEqual(first);expect(await stock()).toBe(3);
 expect(await value(db,"select sum(debit_kobo-credit_kobo)::text v from tenant_journal_lines where company_id=$1 and account_code='2300'",[cid])).toBe('-6000');
 await expect(cmd('receive',{...data,acquisition_cost_kobo:7501},key)).rejects.toThrow('different input');await expect(cmd('receive',data)).rejects.toThrow('tenant_serial_identity');expect(await stock()).toBe(3);
 expect(await value(db,'select count(*)::int v from stock_movements where company_id=$1 and command_id=$2',[cid,first.stock_command_id])).toBe(1);
});
it('allows scoped inventory work without cost leakage or financial opening-balance shortcuts',async()=>{
 const snapshot=await identity(db,actors.staff,()=>value<{units:Record<string,unknown>[];book_value_kobo:null;can_configure:boolean}>(db,'select tenant_inventory_snapshot($1) v',[cid]));expect(snapshot.units).toHaveLength(3);expect(snapshot.book_value_kobo).toBeNull();expect(snapshot.can_configure).toBe(false);expect(snapshot.units.every(u=>u.acquisition_cost_kobo===null&&u.recorded_unit_cost_kobo===null)).toBe(true);
 const choices=await identity(db,actors.staff,()=>value<{units:Record<string,unknown>[]}>(db,'select tenant_inventory_choices($1,$2,$3) v',[cid,product,wid]));expect(choices.units).toHaveLength(3);expect(JSON.stringify(choices)).not.toContain('cost');
 await expect(cmd('metadata',{unit_id:first,acquisition_cost_kobo:8000,cost_confirmed:true,reference:'HOSTILE-COST-REF',note:'Unauthorized supporting cost alteration'},randomUUID(),actors.staff)).rejects.toThrow('Forbidden');
 await expect(cmd('receive',{...receipt('BLOCKED-OPENING'),classification:'opening'},randomUUID(),actors.staff)).rejects.toThrow('Forbidden');expect(await stock()).toBe(3);
 await cmd('receive',{...receipt('SN-004'),classification:'received_unbilled'},randomUUID(),actors.staff);expect(await stock()).toBe(4);
 await expect(identity(db,actors.staff,()=>db.query('select tenant_inventory_choices($1,$2,$3)',[cid,product,other]))).rejects.toThrow('Forbidden');
});
it('audits metadata corrections, preserves unknown costs and scopes exact IMEI history',async()=>{
 await cmd('metadata',{unit_id:first,bin:'A-03',acquisition_cost_kobo:8000,cost_confirmed:true,reference:'CORRECTED-PURCHASE-REF',note:'Supporting purchase evidence verified and corrected'});
 const detail=await identity(db,actors.a,()=>value<{units:{imei:string;bin:string;acquisition_cost_kobo:string|null}[];history_count:number;cost_history_count:number}>(db,"select tenant_inventory_snapshot($1,null,null,'001234567890123','',1,$2) v",[cid,first]));expect(detail.units[0]).toMatchObject({imei:'001234567890123',bin:'A-03',acquisition_cost_kobo:'8000'});expect(detail.history_count).toBe(2);expect(detail.cost_history_count).toBe(2);
 await cmd('metadata',{unit_id:first,acquisition_cost_kobo:null,cost_confirmed:true,reference:'WITHDRAWN-PURCHASE-REF',note:'Incorrect purchase reference withdrawn pending original invoice'});expect(await value(db,'select acquisition_cost_kobo v from tenant_serial_units where company_id=$1 and id=$2',[cid,first])).toBeNull();
 const privateUnit=await cmd('receive',{...receipt('PRIVATE-UNIT'),warehouse_id:other,classification:'received_unbilled'});await expect(identity(db,actors.staff,()=>db.query("select tenant_inventory_snapshot($1,null,null,'','',1,$2)",[cid,(privateUnit.unit_ids as string[])[0]]))).rejects.toThrow('Forbidden');
 const scoped=await identity(db,actors.staff,()=>value<{unit_count:number;cost_history:unknown[]}>(db,'select tenant_inventory_snapshot($1) v',[cid]));expect(scoped.unit_count).toBe(4);expect(scoped.cost_history).toEqual([]);
});
it('keeps an opened unit tied to its own working product instead of another catalogue default',async()=>{
 await commerce('product',{name:'A different catalogue default',slug:'a-different-default',category_id:category,price_kobo:20000,image:'/window.svg',active:true,options:{}});
 const detail=await identity(db,actors.a,()=>value<{products:{id:string}[];units:{product_id:string}[]}>(db,"select tenant_inventory_snapshot($1,null,null,'','',1,$2) v",[cid,first]));expect(detail.products.map(p=>p.id)).toEqual([product]);expect(detail.units[0].product_id).toBe(product);
});
