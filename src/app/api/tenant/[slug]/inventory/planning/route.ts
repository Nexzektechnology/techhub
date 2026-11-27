import {NextResponse} from 'next/server';
import {platformIdentity} from '@/lib/platform-server';
import {failure} from '@/lib/http';
import {planningFilters} from '@/lib/inventory-planning';
export async function GET(req:Request,{params}:{params:Promise<{slug:string}>}){try{
 const {db}=await platformIdentity(),{slug}=await params,f=planningFilters.parse(Object.fromEntries(new URL(req.url).searchParams)),c=await db.rpc('company_context',{p_slug:slug});if(c.error||!c.data)throw Error('Forbidden');
 const r=await db.rpc('tenant_inventory_planning',{p_company:c.data.id,p_warehouse:f.warehouse||null,p_product:f.product||null,p_query:f.q,p_page:f.page});if(r.error)throw Error(r.error.message);return NextResponse.json(r.data,{headers:{'Cache-Control':'private, no-store'}});
}catch(e){return failure(e);}}
