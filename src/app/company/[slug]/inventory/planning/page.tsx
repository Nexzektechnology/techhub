import Link from 'next/link';
import {platformIdentity} from '@/lib/platform-server';
import {planningFilters,type InventoryPlanning} from '@/lib/inventory-planning';
import {InventoryPlanningWorkspace} from '@/components/inventory-planning-workspace';
export const metadata={title:'Stock replenishment planning',robots:{index:false,follow:false}};
export default async function Page({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {slug}=await params,f=planningFilters.safeParse(await searchParams),workspace=await(async()=>{try{if(!f.success)return null;const {db}=await platformIdentity(),c=await db.rpc('company_context',{p_slug:slug});if(c.error||!c.data)return null;const r=await db.rpc('tenant_inventory_planning',{p_company:c.data.id,p_warehouse:f.data.warehouse||null,p_product:f.data.product||null,p_query:f.data.q,p_page:f.data.page});if(r.error)return null;return {company:c.data,data:r.data as InventoryPlanning};}catch{return null;}})();
 if(!workspace||!f.success)return <main className="platform-root platform-locked"><h1>Stock planning access required</h1><p>You need inventory and reporting access for the same business location. Ask your company administrator to assign both.</p><Link href={`/company/${slug}/inventory`}>Back to inventory</Link><Link href="/workspaces">Your workspaces</Link></main>;
 return <InventoryPlanningWorkspace slug={slug} name={workspace.company.name} brand={workspace.company.brand} data={workspace.data} filters={f.data}/>;
}
