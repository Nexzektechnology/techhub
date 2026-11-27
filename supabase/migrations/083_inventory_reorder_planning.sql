-- Read-only planning from posted business sources. No order or stock mutation.
create index tenant_pos_demand_items on pos_items(company_id,product_id,sale_id);
create index tenant_online_demand_items on order_items(company_id,product_id,order_id);
create function edge_tenant_runtime.scope_083_1(p_company uuid,p_warehouse text default null,p_product text default null,p_query text default '',p_page integer default 1) returns jsonb language plpgsql stable security invoker set search_path=public,pg_temp as $$
declare result jsonb;begin
 if not tenant_verified_user() or company_role(p_company) is null or not tenant_commerce_enabled(p_company) then raise exception 'Forbidden';end if;
 if p_page is null or p_page not between 1 and 100000 or length(coalesce(p_query,''))>100 then raise exception 'Invalid planning filters';end if;
 perform set_config('app.tenant_id',p_company::text,true);
 if not exists(select 1 from warehouses w where w.company_id=p_company and tenant_permission(p_company,'inventory.read',null,w.id) and tenant_permission(p_company,'reports.read',null,w.id) and(p_warehouse is null or w.id=p_warehouse)) then raise exception 'Forbidden';end if;
 with eligible as (
  select i.product_id,i.warehouse_id,p.name product_name,p.sku,w.name warehouse_name,i.on_hand,i.reserved,i.on_hand-i.reserved available,p.reorder_level,
   coalesce(c.safety_stock,0) safety_stock,c.maximum_stock,coalesce(c.lead_time_days,7) lead_time_days,
   least(28,greatest(1,ceil(extract(epoch from(now()-greatest(p.created_at,w.created_at)))/86400)))::integer history_days
  from tenant_inventory i join products p on p.company_id=i.company_id and p.id=i.product_id join warehouses w on w.company_id=i.company_id and w.id=i.warehouse_id
  left join tenant_tracking_products c on c.company_id=p.company_id and c.product_id=p.id
  where i.company_id=p_company and p.archived_at is null and(p_warehouse is null or i.warehouse_id=p_warehouse) and(p_product is null or i.product_id=p_product)
   and tenant_permission(p_company,'inventory.read',null,i.warehouse_id) and tenant_permission(p_company,'reports.read',null,i.warehouse_id)
   and(coalesce(p_query,'')='' or position(lower(p_query) in lower(p.name||' '||coalesce(p.sku,'')))>0)
 ), page_rows as(select * from eligible order by product_name,product_id,warehouse_name,warehouse_id limit 50 offset(p_page-1)*50),
 facts as(
  select b.*,d.*,coalesce((select sum(r.quantity-r.sold-r.returned-r.received-r.damaged-r.missing) from tenant_custody_releases r where r.company_id=p_company and r.product_id=b.product_id and r.destination_warehouse=b.warehouse_id and r.relationship='interbranch' and r.status='released'),0)::bigint inbound_units,
   coalesce((select sum(ri.quantity) from tenant_pos_return_items ri join tenant_pos_returns pr on pr.company_id=ri.company_id and pr.id=ri.return_id join pos_items pi on pi.company_id=ri.company_id and pi.id=ri.item_id join pos_sales ps on ps.company_id=pr.company_id and ps.id=pr.sale_id where ri.company_id=p_company and pi.product_id=b.product_id and ps.warehouse_id=b.warehouse_id and pr.created_at between now()-interval '28 days' and now()),0)::bigint pos_returned_units
  from page_rows b cross join lateral(
   select coalesce(sum(s.quantity),0)::bigint gross_units,count(distinct s.kind||s.source)::integer sale_events,count(distinct(s.happened_at at time zone 'Africa/Lagos')::date)::integer selling_days,
    coalesce(sum(s.quantity) filter(where s.kind='pos'),0)::bigint pos_units,coalesce(sum(s.quantity) filter(where s.kind='online'),0)::bigint online_units,coalesce(sum(s.quantity) filter(where s.kind='affiliate'),0)::bigint affiliate_units
   from(
    select pi.quantity,'pos' kind,ps.id::text source,ps.created_at happened_at from pos_items pi join pos_sales ps on ps.company_id=pi.company_id and ps.id=pi.sale_id where pi.company_id=p_company and pi.product_id=b.product_id and ps.warehouse_id=b.warehouse_id and ps.status in ('paid','credit','partially_paid','refunded') and ps.created_at between now()-interval '28 days' and now()
    union all select oi.quantity,'online',o.id::text,pay.verified_at from order_items oi join orders o on o.company_id=oi.company_id and o.id=oi.order_id join payments pay on pay.reference=o.reference where oi.company_id=p_company and oi.product_id=b.product_id and o.warehouse_id=b.warehouse_id and o.payment_status in ('paid','refunded') and pay.verified_at between now()-interval '28 days' and now()
    union all select e.quantity,'affiliate',e.id::text,e.created_at from tenant_custody_events e join tenant_custody_releases r on r.company_id=e.company_id and r.id=e.release_id where e.company_id=p_company and r.product_id=b.product_id and r.warehouse_id=b.warehouse_id and e.created_at between now()-interval '28 days' and now() and((r.relationship='wholesale_credit' and e.action='release') or(r.relationship in ('consignment','field_agent','sales_rep') and e.action='sale'))
   )s
  )d
 ), evidence as(select *,history_days>=7 and sale_events>=10 and selling_days>=3 usable_history from facts),
 points as(select *,greatest(reorder_level,safety_stock+case when usable_history then ceil(gross_units::numeric*lead_time_days/history_days)::bigint else 0 end) reorder_point,
  case when usable_history then ceil(gross_units::numeric*7/history_days)::bigint else null end forecast_7_days,
  case when usable_history and gross_units>0 then floor(available::numeric*history_days/gross_units)::bigint else null end available_cover_days from evidence),
 targets as(select *,coalesce(maximum_stock,reorder_point+coalesce(forecast_7_days,0)) target_stock from points),
 recommendations as(select *,maximum_stock is not null and maximum_stock<reorder_point policy_conflict,
  case when maximum_stock is not null and maximum_stock<reorder_point then null when available+inbound_units<reorder_point then greatest(0,target_stock-available-inbound_units) else 0 end suggested_units from targets)
 select jsonb_build_object('as_of',now(),'window_days',28,'review_days',7,'count',(select count(*) from eligible),'page',p_page,
  'can_pos',tenant_any_permission(p_company,'orders.read'),'can_books',tenant_any_permission(p_company,'finance.read'),'can_affiliates',tenant_any_permission(p_company,'affiliates.read'),
  'warehouses',coalesce((select jsonb_agg(jsonb_build_object('id',w.id,'name',w.name) order by w.name) from warehouses w where w.company_id=p_company and tenant_permission(p_company,'inventory.read',null,w.id) and tenant_permission(p_company,'reports.read',null,w.id)),'[]'),
  'rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.product_name,r.product_id,r.warehouse_name,r.warehouse_id) from recommendations r),'[]')) into result;
 return result;
end $$;
revoke all on function edge_tenant_runtime.scope_083_1(uuid,text,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function edge_tenant_runtime.scope_083_1(uuid,text,text,text,integer) to edge_tenant_executor;
create function tenant_inventory_planning(p_company uuid,p_warehouse text default null,p_product text default null,p_query text default '',p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare _prior_scope text:=current_setting('app.tenant_id',true);_scoped_result jsonb;
begin
 perform set_config('app.tenant_id','',true);
 _scoped_result:=edge_tenant_runtime.scope_083_1(p_company,p_warehouse,p_product,p_query,p_page);
 perform set_config('app.tenant_id',coalesce(_prior_scope,''),true);
 return _scoped_result;
exception when others then
 perform set_config('app.tenant_id',coalesce(_prior_scope,''),true);
 raise;
end $$;
alter function tenant_inventory_planning(uuid,text,text,text,integer) owner to edge_tenant_executor;
revoke all on function tenant_inventory_planning(uuid,text,text,text,integer) from public,anon,authenticated;
grant execute on function tenant_inventory_planning(uuid,text,text,text,integer) to authenticated;
