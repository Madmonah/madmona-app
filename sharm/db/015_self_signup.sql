-- التسجيل الذاتي لمقدمي الخدمة والسواقين. كل تخصص (provider_kinds) ليه خاناته (signup_fields)
-- ومستنداته (document_requirements) كصفوف في القاعدة، فيتعدلوا من غير كود.

create table sharm.provider_kinds (
  code text primary key,
  name jsonb not null,
  blurb jsonb,
  icon text,
  dashboard text,                  -- صفحة لوحة الشغل بعد التفعيل (لو اتبنت)
  sort int not null default 0,
  is_active boolean not null default true
);

create table sharm.signup_fields (
  id uuid primary key default gen_random_uuid(),
  provider_kind text not null references sharm.provider_kinds(code) on delete cascade,
  code text not null,
  label jsonb not null,
  hint jsonb,
  type text not null default 'text' check (type in ('text','phone','number','date','select','location')),
  options jsonb,                   -- [{"v":"car","l":{"ar":"ملاكي","en":"Car"}}]
  is_required boolean not null default true,
  sort int not null default 0,
  unique (provider_kind, code)
);
alter table sharm.provider_kinds enable row level security;
alter table sharm.signup_fields enable row level security;
alter table sharm.providers add column if not exists profile jsonb not null default '{}'::jsonb;
alter table sharm.document_requirements add column if not exists hint jsonb;

create trigger translate_provider_kinds after insert or update of name, blurb on sharm.provider_kinds
  for each row execute function sharm.enqueue_translations('code', 'name', 'blurb');
create trigger translate_signup_fields after insert or update of label, hint on sharm.signup_fields
  for each row execute function sharm.enqueue_translations('id', 'label', 'hint');

insert into sharm.provider_kinds (code, name, blurb, icon, dashboard, sort) values
 ('driver',        '{"ar":"سواق","en":"Driver"}',                 '{"ar":"مشاوير وتوصيل طلبات، والسعر باتفاقك مع الزبون","en":"Rides and order delivery at a fare you agree with the customer"}', 'car',  '/driver', 1),
 ('supermarket',   '{"ar":"سوبرماركت","en":"Supermarket"}',       '{"ar":"الأصناف جاهزة، اكتب السعر واستقبل الطلبات","en":"The catalog is ready: set prices and receive orders"}', 'bag',  '/store', 2),
 ('pharmacy',      '{"ar":"صيدلية","en":"Pharmacy"}',             '{"ar":"الأصناف جاهزة، اكتب السعر واستقبل الطلبات","en":"The catalog is ready: set prices and receive orders"}', 'pill', '/store', 3),
 ('restaurant',    '{"ar":"مطعم","en":"Restaurant"}',             '{"ar":"طلبات دليفري وحجز ترابيزات","en":"Delivery orders and table bookings"}', 'food', null, 4),
 ('cafe',          '{"ar":"كافيه","en":"Cafe"}',                  '{"ar":"طلبات وحجز","en":"Orders and bookings"}', 'cup',  null, 5),
 ('trip_operator', '{"ar":"منظم رحلات","en":"Trip operator"}',    '{"ar":"رحلات بحرية، سفاري، غطس وسهرات","en":"Sea trips, safari, diving and night shows"}', 'ship', null, 6);

-- ───── الخانات ─────
insert into sharm.signup_fields (provider_kind, code, label, hint, type, options, is_required, sort)
select k, x.code, x.label, x.hint, x.type, x.options, x.req, x.sort
from unnest(array['supermarket','pharmacy','restaurant','cafe','trip_operator']) as k
cross join (values
  ('name_ar',      '{"ar":"اسم النشاط بالعربي","en":"Business name in Arabic"}'::jsonb, null::jsonb, 'text', null::jsonb, true, 1),
  ('name_en',      '{"ar":"اسم النشاط بالإنجليزي","en":"Business name in English"}', null, 'text', null, true, 2),
  ('manager_name', '{"ar":"اسم المسؤول","en":"Manager name"}', null, 'text', null, true, 3),
  ('phone',        '{"ar":"موبايل استقبال الطلبات","en":"Mobile for orders"}', '{"ar":"بكود الدولة","en":"With country code"}', 'phone', null, true, 4),
  ('whatsapp',     '{"ar":"رقم الواتساب","en":"WhatsApp number"}', null, 'phone', null, false, 5),
  ('address',      '{"ar":"العنوان بالتفصيل","en":"Full address"}', null, 'text', null, true, 6),
  ('location',     '{"ar":"موقع النشاط على الخريطة","en":"Location on the map"}', '{"ar":"اضغط وإنت واقف في المكان","en":"Tap while you are at the place"}', 'location', null, true, 7),
  ('hours',        '{"ar":"مواعيد العمل","en":"Working hours"}', '{"ar":"مثال: يوميًا من 9 ص إلى 2 ص","en":"Example: daily 9 am to 2 am"}', 'text', null, true, 8)
) as x(code, label, hint, type, options, req, sort);

insert into sharm.signup_fields (provider_kind, code, label, hint, type, options, is_required, sort)
select k, 'delivery', '{"ar":"التوصيل","en":"Delivery"}'::jsonb, null::jsonb, 'select',
  '[{"v":"store","l":{"ar":"عندي توصيل بسعري","en":"I deliver at my own fee"}},{"v":"madmona","l":{"ar":"عايز سواقين مضمونة","en":"I want Madmona drivers"}}]'::jsonb, true, 9
from unnest(array['supermarket','pharmacy','restaurant','cafe']) as k;

insert into sharm.signup_fields (provider_kind, code, label, hint, type, options, is_required, sort) values
 ('pharmacy', 'pharmacist_name', '{"ar":"اسم الصيدلي المسؤول","en":"Responsible pharmacist"}', null, 'text', null, true, 10),
 ('pharmacy', 'open_24h', '{"ar":"شغال 24 ساعة؟","en":"Open 24 hours?"}', null, 'select', '[{"v":"yes","l":{"ar":"أيوه","en":"Yes"}},{"v":"no","l":{"ar":"لا","en":"No"}}]', true, 11),
 ('restaurant', 'cuisine', '{"ar":"نوع الأكل","en":"Cuisine"}', null, 'select', '[{"v":"grills","l":{"ar":"مشويات","en":"Grills"}},{"v":"seafood","l":{"ar":"أسماك","en":"Seafood"}},{"v":"egyptian","l":{"ar":"مأكولات مصرية","en":"Egyptian"}},{"v":"pizza","l":{"ar":"بيتزا ومعجنات","en":"Pizza & pastries"}},{"v":"international","l":{"ar":"مأكولات عالمية","en":"International"}},{"v":"sweets","l":{"ar":"حلويات","en":"Sweets"}}]', true, 10),
 ('restaurant', 'prep_minutes', '{"ar":"متوسط وقت تحضير الطلب بالدقايق","en":"Average preparation time in minutes"}', null, 'number', null, true, 11),
 ('cafe', 'prep_minutes', '{"ar":"متوسط وقت تحضير الطلب بالدقايق","en":"Average preparation time in minutes"}', null, 'number', null, true, 11),
 ('trip_operator', 'activity', '{"ar":"نوع الرحلات","en":"Type of trips"}', null, 'select', '[{"v":"sea","l":{"ar":"رحلات بحرية ويخوت","en":"Sea trips & yachts"}},{"v":"safari","l":{"ar":"سفاري","en":"Safari"}},{"v":"diving","l":{"ar":"غطس وسنوركل","en":"Diving & snorkelling"}},{"v":"night","l":{"ar":"سهرات وعروض","en":"Night shows"}},{"v":"mixed","l":{"ar":"أكتر من نوع","en":"Several types"}}]', true, 10),
 ('trip_operator', 'license_no', '{"ar":"رقم ترخيص الشركة السياحية","en":"Tourism company licence number"}', null, 'text', null, true, 11),
 ('driver', 'name_ar', '{"ar":"الاسم بالكامل بالعربي","en":"Full name in Arabic"}', null, 'text', null, true, 1),
 ('driver', 'name_en', '{"ar":"الاسم بالإنجليزي","en":"Name in English"}', '{"ar":"زي ما هيظهر للسائح","en":"As tourists will see it"}', 'text', null, true, 2),
 ('driver', 'phone', '{"ar":"رقم الموبايل","en":"Mobile number"}', '{"ar":"بكود الدولة","en":"With country code"}', 'phone', null, true, 3),
 ('driver', 'birth_date', '{"ar":"تاريخ الميلاد","en":"Date of birth"}', null, 'date', null, true, 4),
 ('driver', 'vehicle_class', '{"ar":"نوع العربية","en":"Vehicle type"}', null, 'select', '[{"v":"car","l":{"ar":"ملاكي","en":"Car"}},{"v":"van","l":{"ar":"ميكروباص","en":"Van"}},{"v":"limo","l":{"ar":"ليموزين","en":"Limousine"}}]', true, 5),
 ('driver', 'make', '{"ar":"ماركة العربية","en":"Vehicle make"}', null, 'text', null, true, 6),
 ('driver', 'model', '{"ar":"الموديل","en":"Model"}', null, 'text', null, true, 7),
 ('driver', 'year', '{"ar":"سنة الصنع","en":"Year"}', null, 'number', null, true, 8),
 ('driver', 'color', '{"ar":"اللون","en":"Colour"}', null, 'text', null, true, 9),
 ('driver', 'plate', '{"ar":"رقم اللوحة","en":"Plate number"}', null, 'text', null, true, 10),
 ('driver', 'seats', '{"ar":"عدد الركاب","en":"Passenger seats"}', null, 'number', null, true, 11);

-- ───── المستندات ─────
delete from sharm.translation_queue where table_name = 'document_requirements';
delete from sharm.document_requirements;
insert into sharm.document_requirements (provider_kind, code, name, is_required, blocks_activation, sort) values
 ('driver','personal_photo',        '{"ar":"صورة شخصية واضحة","en":"Clear personal photo"}', true, true, 1),
 ('driver','driving_license_front', '{"ar":"رخصة القيادة (الوش)","en":"Driving licence (front)"}', true, true, 2),
 ('driver','driving_license_back',  '{"ar":"رخصة القيادة (الضهر)","en":"Driving licence (back)"}', true, true, 3),
 ('driver','national_id_front',     '{"ar":"بطاقة الرقم القومي (الوش)","en":"National ID (front)"}', true, true, 4),
 ('driver','national_id_back',      '{"ar":"بطاقة الرقم القومي (الضهر)","en":"National ID (back)"}', true, true, 5),
 ('driver','car_license_front',     '{"ar":"رخصة العربية (الوش)","en":"Vehicle licence (front)"}', true, true, 6),
 ('driver','car_license_back',      '{"ar":"رخصة العربية (الضهر)","en":"Vehicle licence (back)"}', true, true, 7),
 ('driver','vehicle_photo',         '{"ar":"صورة العربية من قدام باللوحة","en":"Photo of the vehicle from the front with the plate"}', true, true, 8),
 ('driver','criminal_record',       '{"ar":"صحيفة الحالة الجنائية (الفيش)","en":"Criminal record certificate"}', true, false, 9);

insert into sharm.document_requirements (provider_kind, code, name, is_required, blocks_activation, sort)
select k, x.code, x.name, x.req, x.blk, x.sort
from unnest(array['supermarket','pharmacy','restaurant','cafe','trip_operator']) as k
cross join (values
  ('commercial_register', '{"ar":"السجل التجاري","en":"Commercial register"}'::jsonb, true, true, 10),
  ('tax_card',            '{"ar":"البطاقة الضريبية","en":"Tax card"}', true, true, 11),
  ('owner_id',            '{"ar":"بطاقة المالك أو المسؤول","en":"Owner or manager ID"}', true, true, 12),
  ('storefront_photo',    '{"ar":"صورة واجهة المكان","en":"Photo of the storefront"}', true, true, 13),
  ('logo',                '{"ar":"اللوجو","en":"Logo"}', false, false, 14)
) as x(code, name, req, blk, sort);

insert into sharm.document_requirements (provider_kind, code, name, is_required, blocks_activation, sort) values
 ('pharmacy','pharmacy_license', '{"ar":"ترخيص الصيدلية","en":"Pharmacy licence"}', true, true, 1),
 ('pharmacy','pharmacist_card',  '{"ar":"كارنيه نقابة الصيادلة","en":"Pharmacists syndicate card"}', true, true, 2),
 ('restaurant','menu_photos',    '{"ar":"صورة المنيو","en":"Photo of the menu"}', true, false, 1),
 ('restaurant','health_cert',    '{"ar":"الشهادة الصحية","en":"Health certificate"}', false, false, 2),
 ('cafe','menu_photos',          '{"ar":"صورة المنيو","en":"Photo of the menu"}', true, false, 1),
 ('trip_operator','tourism_license', '{"ar":"ترخيص وزارة السياحة","en":"Ministry of Tourism licence"}', true, true, 1);

-- ───── الدوال ─────
create or replace function public.sharm_signup_meta() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'code', k.code, 'name', k.name, 'blurb', k.blurb, 'icon', k.icon, 'dashboard', k.dashboard,
    'fields', (select coalesce(jsonb_agg(jsonb_build_object('code', f.code, 'label', f.label, 'hint', f.hint, 'type', f.type,
                 'options', f.options, 'required', f.is_required) order by f.sort), '[]'::jsonb) from signup_fields f where f.provider_kind = k.code),
    'documents', (select coalesce(jsonb_agg(jsonb_build_object('code', d.code, 'name', d.name, 'hint', d.hint,
                 'required', d.is_required, 'blocking', d.blocks_activation) order by d.sort), '[]'::jsonb) from document_requirements d where d.provider_kind = k.code)
  ) order by k.sort), '[]'::jsonb)
  from provider_kinds k where k.is_active;
$$;

create or replace function public.sharm_signup(p_kind text, p_data jsonb) returns uuid
language plpgsql security definer set search_path = sharm as $$
declare em text := lower(auth.jwt() ->> 'email'); pid uuid; missing text; nm jsonb; ph text; d jsonb := coalesce(p_data, '{}'::jsonb);
        la float8 := nullif(d ->> 'lat', '')::float8; lo float8 := nullif(d ->> 'lng', '')::float8;
begin
  if em is null then raise exception 'login_required'; end if;
  if not exists (select 1 from provider_kinds where code = p_kind and is_active) then raise exception 'bad_kind'; end if;
  select string_agg(f.code, ',') into missing from signup_fields f
   where f.provider_kind = p_kind and f.is_required
     and case when f.type = 'location' then la is null or lo is null else btrim(coalesce(d ->> f.code, '')) = '' end;
  if missing is not null then raise exception 'missing_fields:%', missing; end if;
  nm := jsonb_strip_nulls(jsonb_build_object('ar', nullif(btrim(d ->> 'name_ar'), ''), 'en', nullif(btrim(d ->> 'name_en'), '')));
  if nm = '{}'::jsonb then raise exception 'name_required'; end if;
  ph := norm_phone(d ->> 'phone');

  select id into pid from providers where kind = p_kind and lower(owner_email) = em order by created_at limit 1;
  if pid is null then
    insert into providers (city_id, kind, name, phone, lat, lng, address, status, owner_email, profile, delivery_mode)
    values ((select id from cities where slug = 'sharm-el-sheikh'), p_kind, nm, ph, la, lo,
            case when d ? 'address' then jsonb_build_object('text', d ->> 'address') end, 'pending', em, d,
            case when d ->> 'delivery' = 'madmona' then 'madmona' else 'store' end)
    returning id into pid;
  else
    update providers set name = nm, phone = ph, lat = coalesce(la, lat), lng = coalesce(lo, lng),
           address = case when d ? 'address' then jsonb_build_object('text', d ->> 'address') else address end,
           profile = d,
           delivery_mode = case when d ->> 'delivery' in ('store','madmona') then d ->> 'delivery' else delivery_mode end
     where id = pid;
  end if;
  if p_kind = 'driver' then
    delete from vehicles where provider_id = pid;
    insert into vehicles (provider_id, class, make, model, color, plate, seats)
    values (pid, coalesce(nullif(d ->> 'vehicle_class', ''), 'car'), d ->> 'make',
            btrim(coalesce(d ->> 'model', '') || ' ' || coalesce(d ->> 'year', '')), d ->> 'color', d ->> 'plate', nullif(d ->> 'seats', '')::int);
  end if;
  return pid;
end $$;

create or replace function public.sharm_my_applications() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'kind', p.kind, 'name', p.name, 'status', p.status, 'profile', p.profile,
    'dashboard', (select dashboard from provider_kinds where code = p.kind),
    'documents', (select coalesce(jsonb_agg(jsonb_build_object('code', r.code, 'name', r.name, 'hint', r.hint,
        'required', r.is_required, 'blocking', r.blocks_activation,
        'status', coalesce((select pd.status from provider_documents pd where pd.provider_id = p.id and pd.requirement_id = r.id), 'missing')
      ) order by r.sort), '[]'::jsonb) from document_requirements r where r.provider_kind = p.kind)
  ) order by p.created_at), '[]'::jsonb)
  from providers p
  where auth.jwt() ->> 'email' is not null and lower(p.owner_email) = lower(auth.jwt() ->> 'email');
$$;

create or replace function public.sharm_signup_doc(p_provider uuid, p_code text, p_path text) returns void
language plpgsql security definer set search_path = sharm as $$
declare rid uuid;
begin
  if not my_provider(p_provider) then raise exception 'not_your_account' using errcode = '42501'; end if;
  if p_path is null or split_part(p_path, '/', 1) <> p_provider::text then raise exception 'bad_path'; end if;
  select r.id into rid from document_requirements r join providers p on p.kind = r.provider_kind where p.id = p_provider and r.code = p_code;
  if rid is null then raise exception 'bad_document'; end if;
  insert into provider_documents (provider_id, requirement_id, file_path, status) values (p_provider, rid, p_path, 'submitted')
  on conflict (provider_id, requirement_id) do update set file_path = excluded.file_path, status = 'submitted', reviewed_by = null, reviewed_at = null;
end $$;

create or replace function public.sharm_admin_provider(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select jsonb_build_object(
    'id', p.id, 'kind', p.kind, 'profile', p.profile,
    'fields', (select coalesce(jsonb_agg(jsonb_build_object('code', f.code, 'label', f.label, 'type', f.type, 'options', f.options) order by f.sort), '[]'::jsonb) from signup_fields f where f.provider_kind = p.kind),
    'documents', (select coalesce(jsonb_agg(jsonb_build_object('code', r.code, 'name', r.name, 'required', r.is_required, 'blocking', r.blocks_activation,
        'id', pd.id, 'status', coalesce(pd.status, 'missing'), 'path', pd.file_path) order by r.sort), '[]'::jsonb)
      from document_requirements r left join provider_documents pd on pd.requirement_id = r.id and pd.provider_id = p.id
      where r.provider_kind = p.kind))
    from providers p where p.id = p_id);
end $$;

create or replace function public.sharm_admin_set_doc(p_doc uuid, p_status text) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_status not in ('approved','rejected','submitted') then raise exception 'bad_status'; end if;
  update provider_documents set status = p_status, reviewed_at = now() where id = p_doc;
end $$;

-- قايمة الأدمن بقت بتقول كام مستند أساسي ناقص لكل مقدم خدمة
create or replace function public.sharm_admin_providers() returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'kind', p.kind, 'name', p.name, 'phone', p.phone, 'status', p.status, 'owner_email', p.owner_email,
      'self_signup', p.profile <> '{}'::jsonb,
      'place', (select pl.name from places pl where pl.provider_id = p.id limit 1),
      'products', (select count(*) from provider_products pp where pp.provider_id = p.id),
      'orders', (select count(*) from orders o where o.provider_id = p.id),
      'docs_missing', (select count(*) from document_requirements r where r.provider_kind = p.kind and r.is_required and r.blocks_activation
                         and not exists (select 1 from provider_documents pd where pd.provider_id = p.id and pd.requirement_id = r.id and pd.status in ('submitted','approved'))),
      'docs_to_review', (select count(*) from provider_documents pd where pd.provider_id = p.id and pd.status = 'submitted')
    ) order by (p.status = 'pending') desc, p.created_at desc), '[]'::jsonb) from providers p);
end $$;

-- ───── مخزن مستندات مقدمي الخدمة (خاص) ─────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('provider-docs', 'provider-docs', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic','application/pdf'])
on conflict (id) do nothing;

grant usage on schema sharm to authenticated;
grant execute on function sharm.my_provider(uuid) to authenticated;

create policy "provider docs insert by owner" on storage.objects for insert to authenticated
  with check (bucket_id = 'provider-docs' and sharm.my_provider(((storage.foldername(name))[1])::uuid));
create policy "provider docs update by owner" on storage.objects for update to authenticated
  using (bucket_id = 'provider-docs' and sharm.my_provider(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'provider-docs' and sharm.my_provider(((storage.foldername(name))[1])::uuid));
create policy "provider docs read by owner or admin" on storage.objects for select to authenticated
  using (bucket_id = 'provider-docs' and sharm.my_provider(((storage.foldername(name))[1])::uuid));

grant execute on function public.sharm_signup_meta(), public.sharm_signup(text, jsonb), public.sharm_my_applications(),
  public.sharm_signup_doc(uuid, text, text), public.sharm_admin_provider(uuid), public.sharm_admin_set_doc(uuid, text) to anon, authenticated;
