-- نسبة مضمونة والإعدادات بقت تتعدل من لوحة الأدمن، ومعاها كشف العمولات المستحقة على كل مقدم خدمة.
-- الدفع كله كاش بين الزبون ومقدم الخدمة. المنصة بتسجل العمولة «مستحقة» بس، والتحصيل بلينك زبوني
-- خارج المنصة، وبعدها الأدمن يعلّم إنها اتدفعت.

alter table sharm.commission_ledger
  add column if not exists currency text not null default 'EGP',
  add column if not exists paid_at timestamptz,
  add column if not exists paid_ref text;
create index if not exists ledger_provider_status on sharm.commission_ledger (provider_id, status);

-- عملة العمولة = عملة الطلب أو المشوار اللي اتحسبت عليه
create or replace function sharm.ledger_currency() returns trigger
language plpgsql security definer set search_path = sharm as $$
declare c text;
begin
  if new.ride_id is not null then select currency into c from rides where id = new.ride_id;
  elsif new.order_id is not null then select currency into c from orders where id = new.order_id;
  end if;
  new.currency := coalesce(c, new.currency, 'EGP');
  return new;
end $$;
drop trigger if exists ledger_currency on sharm.commission_ledger;
create trigger ledger_currency before insert on sharm.commission_ledger for each row execute function sharm.ledger_currency();

-- العمولة = نسبة من القيمة + مبلغ ثابت (أي واحد منهم ممكن يبقى فاضي)، من أحدث قاعدة للخدمة
create or replace function sharm.service_commission(p_service text, p_amount numeric) returns numeric
language sql stable set search_path = sharm as $$
  select coalesce((select round(coalesce(p_amount * r.percent / 100, 0) + coalesce(r.fixed_amount, 0), 2)
                     from commission_rules r where r.service_code = p_service and r.active_from <= now()
                    order by r.active_from desc, r.id desc limit 1), 0);
$$;

-- ───── الأدمن: النسب والإعدادات ─────
create or replace function public.sharm_admin_config() returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'services', (select coalesce(jsonb_agg(jsonb_build_object('code', s.code, 'name', s.name, 'is_active', s.is_active,
          'percent', r.percent, 'fixed', r.fixed_amount, 'since', r.active_from) order by s.sort), '[]'::jsonb)
        from services s
        left join lateral (select cr.percent, cr.fixed_amount, cr.active_from from commission_rules cr
                            where cr.service_code = s.code and cr.active_from <= now()
                            order by cr.active_from desc, cr.id desc limit 1) r on true),
    'settings', (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from settings
                  where key in ('docs_after_orders','shop_trip_fee_usd','taxi_flag_egp','taxi_per_km_egp','signup_auto_activate','soft_opening')));
end $$;

-- كل تعديل بيتسجل قاعدة جديدة، فالطلبات القديمة تفضل بنسبتها والجديدة تاخد النسبة الجديدة
create or replace function public.sharm_admin_set_commission(p_service text, p_percent numeric, p_fixed numeric) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if not exists (select 1 from services where code = p_service) then raise exception 'bad_service'; end if;
  if coalesce(p_percent, 0) < 0 or coalesce(p_percent, 0) > 100 or coalesce(p_fixed, 0) < 0 then raise exception 'bad_value'; end if;
  insert into commission_rules (service_code, percent, fixed_amount)
  values (p_service, nullif(p_percent, 0), nullif(p_fixed, 0));
end $$;

create or replace function public.sharm_admin_set_setting(p_key text, p_value text) returns void
language plpgsql security definer set search_path = sharm as $$
declare v jsonb; n numeric;
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_key in ('signup_auto_activate','soft_opening') then
    if p_value not in ('true','false') then raise exception 'bad_value'; end if;
    v := to_jsonb(p_value = 'true');
  elsif p_key in ('docs_after_orders','shop_trip_fee_usd','taxi_flag_egp','taxi_per_km_egp') then
    begin n := p_value::numeric; exception when others then raise exception 'bad_value'; end;
    if n < 0 or (p_key = 'docs_after_orders' and n <> trunc(n)) then raise exception 'bad_value'; end if;
    v := to_jsonb(n);
  else
    raise exception 'bad_key';
  end if;
  insert into settings (key, value) values (p_key, v)
  on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;

-- ───── الأدمن: كشف العمولات ─────
create or replace function public.sharm_admin_commissions() returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(s.x order by (s.x ->> 'due')::numeric desc, s.x ->> 'last_at' desc), '[]'::jsonb) from (
    select jsonb_build_object('provider_id', p.id, 'name', p.name, 'kind', p.kind, 'phone', p.phone, 'currency', l.currency,
      'due', coalesce(sum(l.amount) filter (where l.status = 'due'), 0),
      'paid', coalesce(sum(l.amount) filter (where l.status = 'paid'), 0),
      'items_due', count(*) filter (where l.status = 'due'),
      'last_at', max(l.created_at)) as x
    from commission_ledger l join providers p on p.id = l.provider_id
    group by p.id, p.name, p.kind, p.phone, l.currency) s);
end $$;

-- بعد ما مقدم الخدمة يحوّل بلينك زبوني، الأدمن يعلّم المستحق عليه «اتدفع» ويكتب مرجع التحويل
create or replace function public.sharm_admin_mark_commission_paid(p_provider uuid, p_currency text, p_ref text) returns numeric
language plpgsql security definer set search_path = sharm as $$
declare total numeric;
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  with u as (
    update commission_ledger set status = 'paid', paid_at = now(), paid_ref = nullif(btrim(coalesce(p_ref, '')), '')
     where provider_id = p_provider and currency = p_currency and status = 'due'
    returning amount)
  select coalesce(sum(amount), 0) into total from u;
  return total;
end $$;

-- ───── مقدم الخدمة: عليه كام لمضمونة ─────
create or replace function public.sharm_my_commission(p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_account' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('currency', currency, 'due', due)), '[]'::jsonb) from (
    select currency, sum(amount) as due from commission_ledger
     where provider_id = p_provider and status = 'due' group by currency having sum(amount) > 0) s);
end $$;

grant execute on function public.sharm_admin_config(), public.sharm_admin_set_commission(text, numeric, numeric),
  public.sharm_admin_set_setting(text, text), public.sharm_admin_commissions(),
  public.sharm_admin_mark_commission_paid(uuid, text, text), public.sharm_my_commission(uuid) to anon, authenticated;
