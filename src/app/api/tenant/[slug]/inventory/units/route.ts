import {NextResponse} from 'next/server';
import {platformIdentity} from '@/lib/platform-server';
import {failure} from '@/lib/http';
import {unitChoiceFilters} from '@/lib/tenant-inventory';
export async function GET(req:Request,{params}:{params:Promise<{slug:string}>}){try{
 const {db}=await platformIdentity(),{slug}=await params,f=unitChoiceFilters.parse(Object.fromEntries(new URL(req.url).searchParams));const c=await db.rpc('company_context',{p_slug:slug});if(c.error||!c.data)throw Error('Forbidden');
 const r=await db.rpc('tenant_inventory_choices',{p_company:c.data.id,p_product:f.product,p_warehouse:f.warehouse,p_query:f.q,p_page:f.page,p_options:f.options});if(r.error)throw Error(r.error.message);return NextResponse.json(r.data,{headers:{'Cache-Control':'private, no-store'}});
}catch(e){return failure(e);}}
