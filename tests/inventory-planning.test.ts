import {beforeAll,afterAll,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import type {PGlite} from '@electric-sql/pglite';
import {tenantDatabase,actors,identity,value,company} from './helpers/tenant-db';
import type {InventoryPlanning} from '../src/lib/inventory-planning';
let db:PGlite,cid:string,wid:string,privateWid:string,pid:string,session:string;
const commerce=(action:string,data:unknown)=>identity(db,actors.a,()=>value<{id:string}>(db,'select tenant_commerce_command($1,$2,$3) v',[cid,action,data]));
const plan=(warehouse:string|null=null,q='',who=actors.a)=>identity(db,who,()=>value<InventoryPlanning>(db,'select tenant_inventory_planning($1,$2,null,$3) v',[cid,warehouse,q]));
beforeAll(async()=>{
 db=await tenantDatabase();cid=await company(db,'a','planning-company');const branch=(await commerce('branch',{name:'Lagos'})).id;wid=(await commerce('warehouse',{name:'Main',branch_id:branch})).id;privateWid=(await commerce('warehouse',{name:'Private',branch_id:branch})).id;const category=(await commerce('category',{name:'Devices'})).id;pid=(await commerce('product',{name:'Planning device',slug:'planning-device',category_id:category,price_kobo:10000,image:'/window.svg',options:{},active:true})).id;
 await db.query("update products set created_at=now()-interval '40 days',reorder_level=4 where company_id=$1 and id=$2",[cid,pid]);await db.query("update warehouses set created_at=now()-interval '40 days' where company_id=$1",[cid]);
 for(const warehouse of[wid,privateWid])await commerce('stock',{product_id:pid,warehouse_id:warehouse,delta:4,reason:'Verified current physical stock for planning acceptance'});
 await identity(db,actors.a,()=>db.query("select tenant_inventory_command($1,$2,'configure',$3)",[cid,randomUUID(),{product_id:pid,safety_stock:2,maximum_stock:20,lead_time_days:7,warranty_days:0}]));
 const register=await identity(db,actors.a,()=>value<{id:string}>(db,"select tenant_pos_command($1,$2,'register',$3) v",[cid,randomUUID(),{warehouse_id:wid,name:'Planning counter'}]));session=(await identity(db,actors.a,()=>value<{id:string}>(db,"select tenant_pos_command($1,$2,'open',$3) v",[cid,randomUUID(),{register_id:register.id,opening_kobo:0}]))).id;
 // Trusted historical fixture rows: the current physical count above is
 // independent of these past sales. No browser can insert source records.
 for(let i=0;i<12;i++){
  const sale=randomUUID(),status=i===10?'expired':'paid',age=i===11?35:i%3+1,qty=i>=10?50:1;
  await db.query("insert into pos_sales(company_id,id,created_by,buyer,method,status,total_kobo,reference,fingerprint,warehouse_id,session_id,subtotal_kobo,paid_kobo,created_at) values($1,$2,$3,'{}','cash',$4,$5,$6,$7,$8,$9,$5,$5,now()-make_interval(days=>$10))",[cid,sale,actors.a,status,qty*10000,'PLANNING-'+sale,sale,wid,session,age]);
  await db.query("insert into pos_items(company_id,sale_id,product_id,name,quantity,price_kobo,options) values($1,$2,$3,'Planning device',$4,10000,'{}')",[cid,sale,pid,qty]);
 }
});
afterAll(async()=>db?.close());
it('uses completed in-window sources and exact configured policies without inventing demand from expired reservations',async()=>{
 const p=await plan(wid),row=p.rows[0];expect(p.count).toBe(1);expect(row).toMatchObject({gross_units:10,pos_units:10,online_units:0,affiliate_units:0,sale_events:10,selling_days:3,history_days:28,usable_history:true,available:4,reorder_point:5,target_stock:20,forecast_7_days:3,available_cover_days:11,suggested_units:16});expect(JSON.stringify(p)).not.toContain('cost_kobo');
});
it('keeps thin-history forecasts unknown and blocks a contradictory maximum instead of overriding it',async()=>{
 const privateRow=(await plan(privateWid)).rows[0];expect(privateRow.usable_history).toBe(false);expect(privateRow.forecast_7_days).toBeNull();expect(privateRow.available_cover_days).toBeNull();expect(privateRow.reorder_point).toBe(4);
 await identity(db,actors.a,()=>db.query("select tenant_inventory_command($1,$2,'configure',$3)",[cid,randomUUID(),{product_id:pid,safety_stock:2,maximum_stock:3,lead_time_days:7,warranty_days:0}]));const row=(await plan(wid)).rows[0];expect(row.policy_conflict).toBe(true);expect(row.suggested_units).toBeNull();expect(row.maximum_stock).toBe(3);
});
it('requires inventory and report permission in the same location and keeps search literal',async()=>{
 await identity(db,actors.a,()=>db.query("select company_set_member($1,'staff@tenant.example','supervisor',true)",[cid]));const role=(await commerce('role',{name:'Scoped planning reader',permissions:['inventory.read','reports.read']})).id;await commerce('binding',{user_id:actors.staff,role_id:role,scope:'warehouse',warehouse_id:wid});
 const scoped=await plan(null,'',actors.staff);expect(scoped.warehouses.map(w=>w.id)).toEqual([wid]);expect(scoped.rows.every(r=>r.warehouse_id===wid)).toBe(true);await expect(plan(privateWid,'',actors.staff)).rejects.toThrow('Forbidden');await expect(plan(null,'',actors.b)).rejects.toThrow('Forbidden');expect((await plan(null,'%')).rows).toEqual([]);
 await identity(db,actors.a,()=>db.query("select company_set_member($1,'customer@tenant.example','supervisor',true)",[cid]));const stockRole=(await commerce('role',{name:'Stock only',permissions:['inventory.read']})).id,reportRole=(await commerce('role',{name:'Report only',permissions:['reports.read']})).id;
 await commerce('binding',{user_id:actors.customer,role_id:stockRole,scope:'warehouse',warehouse_id:wid});await commerce('binding',{user_id:actors.customer,role_id:reportRole,scope:'warehouse',warehouse_id:privateWid});await expect(plan(null,'',actors.customer)).rejects.toThrow('Forbidden');
});
