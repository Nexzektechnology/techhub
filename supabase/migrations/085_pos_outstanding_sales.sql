create function edge_tenant_runtime.scope_085_1(
  p_company uuid,
  p_query text default '',
  p_page integer default 1
) returns jsonb
language plpgsql stable security invoker
set search_path=public,pg_temp
as $$
declare
  search_text text := lower(trim(p_query));
begin
  if not tenant_verified_user()
     or company_role(p_company) is null
     or not tenant_commerce_enabled(p_company)
     or not tenant_any_permission(p_company,'orders.read') then
    raise exception 'Forbidden';
  end if;
  if search_text is null or length(search_text)>100 or p_page is null or p_page not between 1 and 100000 then
    raise exception 'Invalid payment search';
  end if;

  perform set_config('app.tenant_id',p_company::text,true);
  return (
    with outstanding as (
      select s.id, s.reference, s.warehouse_id, w.name as warehouse_name,
             s.buyer->>'name' as customer_name, s.due_date, s.created_at,
             s.total_kobo-s.returned_kobo-s.paid_kobo as balance_kobo
      from pos_sales s
      join warehouses w on w.company_id=s.company_id and w.id=s.warehouse_id
      where s.company_id=p_company
        and s.status in ('credit','partially_paid')
        and s.total_kobo>s.returned_kobo+s.paid_kobo
        and tenant_permission(p_company,'orders.read',null,s.warehouse_id)
        and (search_text='' or strpos(lower(s.reference),search_text)>0
             or strpos(lower(s.buyer->>'name'),search_text)>0)
    ), page as (
      select * from outstanding
      order by created_at desc,id
      limit 25 offset (p_page-1)*25
    )
    select jsonb_build_object(
      'sales',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id) from page),'[]'::jsonb),
      'count',(select count(*) from outstanding)
    )
  );
end;
$$;
revoke all on function edge_tenant_runtime.scope_085_1(uuid,text,integer) from public,anon,authenticated,service_role;
grant execute on function edge_tenant_runtime.scope_085_1(uuid,text,integer) to edge_tenant_executor;
create function public.tenant_pos_outstanding_sales(
  p_company uuid,
  p_query text default '',
  p_page integer default 1
) returns jsonb
language plpgsql stable security definer
set search_path=public,pg_temp
as $$
declare _prior_scope text:=current_setting('app.tenant_id',true);_scoped_result jsonb;
begin
 perform set_config('app.tenant_id','',true);
 _scoped_result:=edge_tenant_runtime.scope_085_1(p_company,p_query,p_page);
 perform set_config('app.tenant_id',coalesce(_prior_scope,''),true);
 return _scoped_result;
exception when others then
 perform set_config('app.tenant_id',coalesce(_prior_scope,''),true);
 raise;
end $$;

alter function public.tenant_pos_outstanding_sales(uuid,text,integer) owner to edge_tenant_executor;
revoke all on function public.tenant_pos_outstanding_sales(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.tenant_pos_outstanding_sales(uuid,text,integer) to authenticated;
