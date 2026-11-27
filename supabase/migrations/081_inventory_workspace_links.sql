alter function tenant_pos_snapshot(uuid,text,text,integer) rename to tenant_pos_snapshot_before_tracking;
revoke all on function tenant_pos_snapshot_before_tracking(uuid,text,text,integer) from public,anon,authenticated;
create function edge_tenant_runtime.scope_081_1(p_company uuid,p_warehouse text default null,p_query text default '',p_page integer default 1) returns jsonb language plpgsql stable security invoker set search_path=public,pg_temp as $$
declare snapshot jsonb;begin
 snapshot=tenant_pos_snapshot_before_tracking(p_company,p_warehouse,p_query,p_page);perform set_config('app.tenant_id',p_company::text,true);
 return jsonb_set(snapshot,'{products}',coalesce((select jsonb_agg(p||jsonb_build_object('tracking_mode',case when tenant_serial_enabled(p_company,p->>'id') then 'serial' else 'none' end)) from jsonb_array_elements(snapshot->'products')p),'[]'));
end $$;
revoke all on function edge_tenant_runtime.scope_081_1(uuid,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function edge_tenant_runtime.scope_081_1(uuid,text,text,integer) to edge_tenant_executor;
create function tenant_pos_snapshot(p_company uuid,p_warehouse text default null,p_query text default '',p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare _prior_scope text:=current_setting('app.tenant_id',true);_scoped_result jsonb;
begin
 perform set_config('app.tenant_id','',true);
 _scoped_result:=edge_tenant_runtime.scope_081_1(p_company,p_warehouse,p_query,p_page);
 perform set_config('app.tenant_id',coalesce(_prior_scope,''),true);
 return _scoped_result;
exception when others then
 perform set_config('app.tenant_id',coalesce(_prior_scope,''),true);
 raise;
end $$;
alter function tenant_pos_snapshot(uuid,text,text,integer) owner to edge_tenant_executor;
revoke all on function tenant_pos_snapshot(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function tenant_pos_snapshot(uuid,text,text,integer) to authenticated;
