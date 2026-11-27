import Link from 'next/link';
import {platformIdentity} from '@/lib/platform-server';
import {posFilters,type PosOutstandingSales,type PosSnapshot} from '@/lib/tenant-pos';
import {TenantPos} from '@/components/tenant-pos';
export const metadata={title:'Sales and point of sale',robots:{index:false,follow:false}};
export default async function Page({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {slug}=await params,parsed=posFilters.safeParse(await searchParams);
 const workspace=await(async()=>{
  try {
   if(!parsed.success)return null;
   const filters=parsed.data,payments=filters.view==='payments';
   const {db,user}=await platformIdentity();
   const company=await db.rpc('company_context',{p_slug:slug});
   if(company.error||!company.data)return null;
   const companyId=company.data.id;
   const [snapshot,selected,outstanding]=await Promise.all([
    db.rpc('tenant_pos_snapshot',{p_company:companyId,p_warehouse:payments?null:filters.warehouse||null,p_query:payments?'':filters.q,p_page:payments?1:filters.page}),
    filters.sale?db.rpc('tenant_pos_get_sale',{p_company:companyId,p_sale:filters.sale}):null,
    payments?db.rpc('tenant_pos_outstanding_sales',{p_company:companyId,p_query:filters.q,p_page:filters.page}):null,
   ]);
   if(snapshot.error)return null;
   return {
    company:company.data,user:user.id,
    data:{...snapshot.data,...(selected&&!selected.error?{selected_sale:selected.data}:{})} as PosSnapshot,
    outstanding:outstanding&&!outstanding.error?outstanding.data as PosOutstandingSales:undefined,
   };
  }catch{return null;}
 })();
 if(!workspace||!parsed.success)return <main className="platform-root platform-locked"><h1>Sales workspace unavailable</h1><p>Sign in with an active company membership and sales permissions for your location.</p><Link href={`/login?next=${encodeURIComponent(`/company/${slug}/pos`)}`}>Sign in</Link><Link href="/workspaces">Your workspaces</Link></main>;
 return <TenantPos slug={slug} name={workspace.company.name} brand={workspace.company.brand} data={workspace.data} actor={workspace.user} filters={parsed.data} outstanding={workspace.outstanding}/>;
}
