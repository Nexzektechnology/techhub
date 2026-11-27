-- New plans only. Existing prices, subscriptions, invoices and administrator
-- overrides are preserved. Each company uses the existing isolated file quota.
do $$
declare tier record;created_plan text;
begin
 for tier in select * from (values
  ('growth-30','Growth','For growing teams of 10–30 staff',30,5368709120::bigint,1500000::bigint),
  ('business-100','Business Plus','For established businesses with 30–100 staff',100,21474836480::bigint,4000000::bigint),
  ('scale-300','Scale','For expanding operations with 100–300 staff',300,80530636800::bigint,10000000::bigint),
  ('enterprise-1000','Enterprise Plus','For large organizations with 300–1,000 staff',1000,268435456000::bigint,25000000::bigint)
 ) as tiers(id,name,description,seats,storage,price) loop
  created_plan=null;
  insert into saas_plans(id,name,description,available,trial_days,grace_days,employee_limit,storage_bytes)
  values(tier.id,tier.name,tier.description,true,14,7,tier.seats,tier.storage)
  on conflict(id) do nothing returning id into created_plan;
  if created_plan is not null then
   insert into saas_prices(plan_id,months,amount_kobo,currency,available) values(created_plan,1,tier.price,'NGN',true);
   insert into saas_plan_modules(plan_id,module) select created_plan,id from saas_module_registry where ready and id in ('branding','field_operations','commerce');
  end if;
 end loop;
end $$;
