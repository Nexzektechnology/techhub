import Link from 'next/link';
import {platformIdentity} from '@/lib/platform-server';
import {inventoryFilters,type InventorySnapshot} from '@/lib/tenant-inventory';
import {InventoryWorkspace} from '@/components/inventory-workspace';
export const metadata={title:'Inventory and traceability',robots:{index:false,follow:false}};
export default async function Page({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {slug}=await params,parsed=inventoryFilters.safeParse(await searchParams);
 const workspace=await(async()=>{try{if(!parsed.success)return null;const {db}=await platformIdentity(),c=await db.rpc('company_context',{p_slug:slug});if(c.error||!c.data)return null;const f=parsed.data,r=await db.rpc('tenant_inventory_snapshot',{p_company:c.data.id,p_warehouse:f.warehouse||null,p_product:f.product||null,p_query:f.q,p_state:f.state,p_page:f.page,p_unit:f.unit||null,p_history_page:f.history_page});if(r.error)return null;return {company:c.data,data:r.data as InventorySnapshot};}catch{return null;}})();
 if(!workspace||!parsed.success)return <main className="platform-root platform-locked"><h1>Inventory access required</h1><p>Use an authorized company account to view stock and identified units in your assigned locations.</p><Link href={`/login?next=${encodeURIComponent(`/company/${slug}/inventory`)}`}>Sign in</Link><Link href="/workspaces">Your workspaces</Link></main>;
 return <InventoryWorkspace key={JSON.stringify([slug,parsed.data.warehouse,parsed.data.product,parsed.data.unit,parsed.data.view])} slug={slug} name={workspace.company.name} brand={workspace.company.brand} data={workspace.data} filters={parsed.data}/>;
}
