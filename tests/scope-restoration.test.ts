import {it,expect} from 'vitest';
import {tenantDatabase,actors,identity,value,company} from './helpers/tenant-db';
it('restores the caller tenant scope and denies browser access to private implementations',async()=>{
 const db=await tenantDatabase();
 try{
  const cid=await company(db,'a','scope-proof');
  await db.exec('begin');
  try{
   await db.query("select set_config('app.tenant_id',$1,true)",[actors.b]);
   await identity(db,actors.a,()=>value(db,'select tenant_affiliate_snapshot($1) v',[cid]));
   expect(await value(db,"select current_setting('app.tenant_id',true) v")).toBe(actors.b);
  }finally{await db.exec('rollback');}
  const exposed=await value(db,"select count(*)::int v from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='edge_tenant_runtime' and p.proname like 'scope_%' and (has_function_privilege('authenticated',p.oid,'EXECUTE') or has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('service_role',p.oid,'EXECUTE'))");
  expect(exposed).toBe(0);
 }finally{await db.close();}
});
