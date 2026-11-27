-- Preserve the original cost reversal, then explicitly align incoming sellable
-- warehouse stock to the current recorded reference cost. This is not FIFO or
-- an acquisition-cost claim. Without this entry a later resale could consume
-- more book inventory than the returned/received units restored.
create function tenant_finance_align_incoming(p_company uuid,p_key uuid,p_product text,p_warehouse text,p_quantity integer,p_original_cost bigint,p_source text) returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare current_cost bigint;difference bigint;lines jsonb;begin
 if exists(select 1 from tenant_journals where company_id=p_company and source_kind='incoming-cost-alignment' and source_id=p_source) then return;end if;
 select cost_kobo into current_cost from products where company_id=p_company and id=p_product;
 if not found or p_quantity is null or p_quantity<1 or p_original_cost is null or p_original_cost<0 then raise exception 'Incoming valuation source unavailable';end if;
 difference=(current_cost-p_original_cost)*p_quantity;if difference=0 then return;end if;
 lines=case when difference>0 then jsonb_build_array(tenant_finance_line('1200',difference,0),tenant_finance_line(case when p_original_cost=0 then '3000' else '4200' end,0,difference)) else jsonb_build_array(tenant_finance_line('5100',-difference,0),tenant_finance_line('1200',0,-difference)) end;
 perform tenant_finance_post(p_company,'incoming-cost-alignment',p_source,(now() at time zone 'Africa/Lagos')::date,p_warehouse,'Incoming sellable stock aligned to recorded cost reference',lines,jsonb_build_object('command_id',p_key,'product_id',p_product,'quantity',p_quantity,'previous_unit_cost_kobo',p_original_cost::text,'current_unit_cost_kobo',current_cost::text,'flow','noncash','valuation','recorded_standard_cost'));
end $$;
alter function tenant_finance_align_incoming(uuid,uuid,text,text,integer,bigint,text) owner to edge_tenant_executor;
revoke all on function tenant_finance_align_incoming(uuid,uuid,text,text,integer,bigint,text) from public,anon,authenticated;
grant execute on function tenant_finance_align_incoming(uuid,uuid,text,text,integer,bigint,text) to edge_tenant_executor;

alter function tenant_pos_command(uuid,uuid,text,jsonb) rename to tenant_pos_command_before_incoming_alignment;
revoke all on function tenant_pos_command_before_incoming_alignment(uuid,uuid,text,jsonb) from public,anon,authenticated;
create function edge_tenant_runtime.scope_084_1(p_company uuid,p_key uuid,p_action text,p_data jsonb) returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare result jsonb;replay boolean;returned record;begin
 if not tenant_verified_user() or company_role(p_company) is null or not tenant_commerce_enabled(p_company) then raise exception 'Forbidden';end if;
 perform set_config('app.tenant_id',p_company::text,true);perform pg_advisory_xact_lock(hashtextextended(p_company::text||p_key::text,0));
 replay=exists(select 1 from tenant_business_commands where company_id=p_company and id=p_key);
 result=tenant_pos_command_before_incoming_alignment(p_company,p_key,p_action,p_data);perform set_config('app.tenant_id',p_company::text,true);
 if p_action='return' and not replay then
  for returned in select ri.item_id,ri.quantity,i.product_id,i.unit_cost_kobo,s.warehouse_id from tenant_pos_return_items ri join pos_items i on i.company_id=ri.company_id and i.id=ri.item_id join pos_sales s on s.company_id=i.company_id and s.id=i.sale_id where ri.company_id=p_company and ri.return_id=p_key and ri.disposition='resellable' loop
   perform tenant_finance_align_incoming(p_company,p_key,returned.product_id,returned.warehouse_id,returned.quantity,returned.unit_cost_kobo,'pos:'||p_key::text||':'||returned.item_id::text);
  end loop;
 end if;return result;
end $$;
revoke all on function edge_tenant_runtime.scope_084_1(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function edge_tenant_runtime.scope_084_1(uuid,uuid,text,jsonb) to edge_tenant_executor;
create function tenant_pos_command(p_company uuid,p_key uuid,p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare _prior_scope text:=current_setting('app.tenant_id',true);_scoped_result jsonb;
begin
 perform set_config('app.tenant_id','',true);
 _scoped_result:=edge_tenant_runtime.scope_084_1(p_company,p_key,p_action,p_data);
 perform set_config('app.tenant_id',coalesce(_prior_scope,''),true);
 return _scoped_result;
exception when others then
 perform set_config('app.tenant_id',coalesce(_prior_scope,''),true);
 raise;
end $$;
alter function tenant_pos_command(uuid,uuid,text,jsonb) owner to edge_tenant_executor;
revoke all on function tenant_pos_command(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function tenant_pos_command(uuid,uuid,text,jsonb) to authenticated;

alter function tenant_affiliate_command(uuid,uuid,text,jsonb) rename to tenant_affiliate_command_before_incoming_alignment;
revoke all on function tenant_affiliate_command_before_incoming_alignment(uuid,uuid,text,jsonb) from public,anon,authenticated;
create function edge_tenant_runtime.scope_084_2(p_company uuid,p_key uuid,p_action text,p_data jsonb) returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare result jsonb;replay boolean;rel tenant_custody_releases;begin
 if not tenant_verified_user() or not tenant_commerce_enabled(p_company) then raise exception 'Forbidden';end if;
 perform set_config('app.tenant_id',p_company::text,true);perform pg_advisory_xact_lock(hashtextextended(p_company::text||p_key::text,0));
 replay=exists(select 1 from tenant_business_commands where company_id=p_company and id=p_key);
 result=tenant_affiliate_command_before_incoming_alignment(p_company,p_key,p_action,p_data);perform set_config('app.tenant_id',p_company::text,true);
 if not replay and(p_action='receive' or(p_action='inspect' and p_data->>'disposition'='resellable')) then
  select * into rel from tenant_custody_releases where company_id=p_company and id=(p_data->>'release_id')::uuid;
  perform tenant_finance_align_incoming(p_company,p_key,rel.product_id,case when p_action='receive' then rel.destination_warehouse else rel.warehouse_id end,(p_data->>'quantity')::integer,rel.unit_cost_kobo,'affiliate:'||p_key::text);
 end if;return result;
end $$;
revoke all on function edge_tenant_runtime.scope_084_2(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function edge_tenant_runtime.scope_084_2(uuid,uuid,text,jsonb) to edge_tenant_executor;
create function tenant_affiliate_command(p_company uuid,p_key uuid,p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare _prior_scope text:=current_setting('app.tenant_id',true);_scoped_result jsonb;
begin
 perform set_config('app.tenant_id','',true);
 _scoped_result:=edge_tenant_runtime.scope_084_2(p_company,p_key,p_action,p_data);
 perform set_config('app.tenant_id',coalesce(_prior_scope,''),true);
 return _scoped_result;
exception when others then
 perform set_config('app.tenant_id',coalesce(_prior_scope,''),true);
 raise;
end $$;
alter function tenant_affiliate_command(uuid,uuid,text,jsonb) owner to edge_tenant_executor;
revoke all on function tenant_affiliate_command(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function tenant_affiliate_command(uuid,uuid,text,jsonb) to authenticated;
