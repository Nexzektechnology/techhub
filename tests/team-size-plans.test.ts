import {beforeAll,afterAll,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import type {PGlite} from '@electric-sql/pglite';
import {tenantDatabase,actors,identity,value} from './helpers/tenant-db';
import {companyTheme} from '../src/lib/saas-contract';
let db:PGlite;
beforeAll(async()=>{db=await tenantDatabase();});afterAll(async()=>db?.close());
it('publishes four priced team tiers with actual per-company seat and storage quotas, preserving owner overrides on replay',async()=>{
 const plans=(await db.query<{id:string;employee_limit:number;storage_bytes:string;amount_kobo:string}>("select p.id,p.employee_limit,p.storage_bytes::text,r.amount_kobo::text from saas_plans p join saas_prices r on r.plan_id=p.id and r.available where p.id in ('growth-30','business-100','scale-300','enterprise-1000') and p.available order by p.employee_limit")).rows;
 expect(plans).toEqual([{id:'growth-30',employee_limit:30,storage_bytes:'5368709120',amount_kobo:'1500000'},{id:'business-100',employee_limit:100,storage_bytes:'21474836480',amount_kobo:'4000000'},{id:'scale-300',employee_limit:300,storage_bytes:'80530636800',amount_kobo:'10000000'},{id:'enterprise-1000',employee_limit:1000,storage_bytes:'268435456000',amount_kobo:'25000000'}]);
 await db.exec("update saas_plans set description='Owner-customized terms' where id='growth-30'");await db.exec(readFileSync('supabase/migrations/082_team_size_plans.sql','utf8'));expect(await value(db,"select description v from saas_plans where id='growth-30'")).toBe('Owner-customized terms');expect(await value(db,"select count(*)::int v from saas_prices where plan_id='growth-30'")).toBe(1);
});
it('onboards an isolated Growth workspace and enforces its staff and private storage allowances',async()=>{
 const registration={name:'Growth Business',slug:'growth-business',plan_id:'growth-30',category:'Retail',email:'a@tenant.example',address:'',phone:'',registration_number:''};
 const cid=await identity(db,actors.a,()=>value(db,'select saas_onboard($1,$2,$3) v',[randomUUID(),registration,companyTheme(registration.name,'#2457C5',registration.email,'')]));
 const portal=await identity(db,actors.a,()=>value<{plan:{employee_limit:number;storage_bytes:number};company:{id:string}}>(db,"select saas_portal('growth-business') v"));expect(portal.company.id).toBe(cid);expect(portal.plan.employee_limit).toBe(30);expect(Number(portal.plan.storage_bytes)).toBe(5368709120);
 await db.query("insert into company_staff_invitations(company_id,email,name,role,approved_by) select $1,'growth-seat-'||n||'@tenant.example','Staff '||n,'supervisor',$2 from generate_series(1,29)n",[cid,actors.a]);
 await expect(db.query("insert into company_staff_invitations(company_id,email,name,role,approved_by) values($1,'one-too-many@tenant.example','Extra Staff','supervisor',$2)",[cid,actors.a])).rejects.toThrow('Employee limit reached');
 await expect(identity(db,actors.b,()=>db.query("select saas_portal('growth-business')"))).rejects.toThrow('Forbidden');
 // Metadata-only setup represents verified existing usage; no real files are uploaded.
 await db.query("insert into saas_assets(company_id,path,mime,size_bytes,state,created_by,created_at) select $1::uuid,'tenants/'||$1::uuid::text||'/documents/'||gen_random_uuid()::text||'.pdf','application/pdf',5242880,'ready',$2,now()-interval '2 hours' from generate_series(1,1023)",[cid,actors.a]);
 await identity(db,actors.a,()=>db.query("select saas_reserve_asset($1,'documents','application/pdf',5242880)",[cid]));
 await expect(identity(db,actors.a,()=>db.query("select saas_reserve_asset($1,'documents','application/pdf',1)",[cid]))).rejects.toThrow('Storage limit');
 await expect(identity(db,actors.b,()=>db.query("select saas_reserve_asset($1,'documents','application/pdf',1)",[cid]))).rejects.toThrow('Forbidden');
});
