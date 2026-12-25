begin;
create schema sharm;
set local search_path = sharm, public, extensions;
-- مضمونة (النسخة الجديدة) — الهيكل الأساسي، كله داينامك من الجداول.
-- الملف ده لسه ما اتطبقش على أي قاعدة بيانات. يتطبق على قاعدة فاضية.
-- القاعدة: مفيش مدينة، لغة، خدمة، نسبة، سعر أو مستند مكتوب في الكود.

create extension if not exists pgcrypto;

-- ───────────── الإعدادات واللغات والمدن ─────────────
create table settings (
  key text primary key,            -- soft_opening, brand_tagline, shop_trip_fee_usd, taxi_flag_egp, taxi_per_km_egp, usd_rate ...
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table languages (
  code text primary key,           -- ar, en, ru, uk, it, de, pl, zh, ja
  name text not null,              -- اسم اللغة بلغتها
  dir text not null default 'ltr' check (dir in ('ltr','rtl')),
  is_active boolean not null default true,
  sort int not null default 0
);

create table country_languages (   -- المارد يختار اللغة من كود دولة الرقم
  dial_code text primary key,      -- +7, +380, +39 ...
  language_code text not null references languages(code)
);

create table translations (        -- نصوص الواجهة
  key text not null,
  language_code text not null references languages(code),
  value text not null,
  primary key (key, language_code)
);

create table cities (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,       -- sharm-el-sheikh
  name jsonb not null,             -- {"ar":"شرم الشيخ","en":"Sharm El Sheikh"}
  lat double precision, lng double precision,
  is_active boolean not null default true
);

-- ───────────── الخدمات والنسب ─────────────
create table services (
  code text primary key,           -- ride, shop_trip, food, mart, pharmacy, trips, stays
  name jsonb not null,
  icon text,
  sort int not null default 0,
  is_active boolean not null default true,
  payment text not null default 'cash' check (payment in ('cash','link_commission')),
  config jsonb not null default '{}'
);

create table commission_rules (    -- نسبة مضمونة لكل خدمة ومدينة
  id uuid primary key default gen_random_uuid(),
  service_code text not null references services(code),
  city_id uuid references cities(id),
  percent numeric(5,2),
  fixed_amount numeric(12,2),
  currency text not null default 'EGP',
  active_from timestamptz not null default now()
);

-- ───────────── المستخدمين ─────────────
create table users (
  id uuid primary key default gen_random_uuid(),
  auth_id uuid unique,             -- حساب جوجل (Supabase Auth) لو موجود
  phone text unique,               -- متوثق بالواتساب العكسي
  phone_verified_at timestamptz,
  email text,
  name text,
  language_code text references languages(code),
  hotel text, room text,
  is_staff boolean not null default false,
  created_at timestamptz not null default now()
);

create table wa_login_codes (      -- العميل يبعت الكود على الواتساب
  code text primary key,
  phone text,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

-- ───────────── مقدمي الخدمة ─────────────
create table providers (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references cities(id),
  kind text not null,              -- driver, supermarket, pharmacy, restaurant, cafe, trip_operator
  name jsonb not null,
  owner_id uuid references users(id),
  phone text,
  lat double precision, lng double precision, address jsonb,
  status text not null default 'pending' check (status in ('pending','active','paused','blocked')),
  is_available boolean not null default false,
  debt_limit numeric(12,2),        -- حد المديونية قبل وقف الطلبات
  created_at timestamptz not null default now()
);

create table document_requirements ( -- مستندات التسجيل لكل نوع
  id uuid primary key default gen_random_uuid(),
  provider_kind text not null,
  code text not null,              -- national_id, driving_license, car_license, criminal_record ...
  name jsonb not null,
  is_required boolean not null default true,
  blocks_activation boolean not null default true,  -- الفيش: مطلوب = true، يمنع التفعيل = false
  sort int not null default 0,
  unique (provider_kind, code)
);

create table provider_documents (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references providers(id) on delete cascade,
  requirement_id uuid not null references document_requirements(id),
  file_path text,
  status text not null default 'missing' check (status in ('missing','submitted','approved','rejected')),
  reviewed_by uuid references users(id),
  reviewed_at timestamptz,
  unique (provider_id, requirement_id)
);

create table vehicles (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references providers(id) on delete cascade,
  class text not null,             -- car, van, limo
  make text, model text, color text, plate text, seats int
);

-- ───────────── الكتالوج ─────────────
create table categories (
  id uuid primary key default gen_random_uuid(),
  service_code text not null references services(code),
  parent_id uuid references categories(id),
  name jsonb not null,
  sort int not null default 0
);

create table master_products (     -- الأصناف الجاهزة (من ملف الكتالوج)
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories(id),
  brand jsonb,
  name jsonb not null,
  size text,
  barcode text,
  image_path text,
  needs_pharmacist boolean not null default false,
  is_active boolean not null default true
);

create table provider_products (   -- المحل يعلّم الصنف ويكتب السعر بس
  provider_id uuid not null references providers(id) on delete cascade,
  product_id uuid not null references master_products(id),
  price numeric(12,2) not null,
  is_available boolean not null default true,
  primary key (provider_id, product_id)
);

create table menu_items (          -- منيو المطاعم والكافيهات
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references providers(id) on delete cascade,
  category_id uuid references categories(id),
  name jsonb not null, description jsonb,
  price numeric(12,2) not null,
  image_path text,
  is_available boolean not null default true
);

-- ───────────── الطلبات (كاش عند الاستلام) ─────────────
create table orders (
  id uuid primary key default gen_random_uuid(),
  service_code text not null references services(code),
  city_id uuid not null references cities(id),
  customer_id uuid not null references users(id),
  provider_id uuid references providers(id),
  status text not null default 'new',  -- new, accepted, rejected, on_the_way, delivered, cancelled
  delivery jsonb,                  -- العنوان، الفندق، الأوضة، الإحداثيات
  items_total numeric(12,2) not null default 0,
  delivery_fee numeric(12,2) not null default 0,
  commission numeric(12,2) not null default 0,
  currency text not null default 'EGP',
  created_at timestamptz not null default now()
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references master_products(id),
  menu_item_id uuid references menu_items(id),
  title jsonb not null,
  qty int not null default 1,
  unit_price numeric(12,2) not null
);

-- ───────────── المشاوير (الراكب يعرض سعره) ─────────────
create table rides (
  id uuid primary key default gen_random_uuid(),
  service_code text not null references services(code),  -- ride أو shop_trip
  city_id uuid not null references cities(id),
  customer_id uuid not null references users(id),
  pickup jsonb not null, dropoff jsonb not null,
  vehicle_class text,
  distance_km numeric(6,2),
  reference_fare numeric(12,2),    -- التعريفة الرسمية الاسترشادية وقت الطلب
  offered_fare numeric(12,2) not null,
  currency text not null default 'EGP',
  status text not null default 'searching', -- searching, accepted, started, done, cancelled
  driver_id uuid references providers(id),
  final_fare numeric(12,2),
  commission numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);

create table ride_offers (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references rides(id) on delete cascade,
  driver_id uuid not null references providers(id),
  fare numeric(12,2) not null,
  eta_min int,
  status text not null default 'open' check (status in ('open','accepted','declined','expired')),
  created_at timestamptz not null default now()
);

-- ───────────── الرحلات والحجز (نسبة مضمونة بلينك) ─────────────
create table experiences (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid references providers(id),
  city_id uuid not null references cities(id),
  kind text not null,              -- sea_trip, buggy_safari, horse_safari, night_show, old_market, soho, farsha ...
  day_part text not null check (day_part in ('day','night')),
  name jsonb not null, description jsonb,
  price numeric(12,2), currency text not null default 'EGP',
  image_path text,
  is_active boolean not null default true
);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references users(id),
  provider_id uuid references providers(id),
  experience_id uuid references experiences(id),
  starts_at timestamptz not null,
  people int not null default 1,
  total numeric(12,2),
  commission numeric(12,2) not null default 0,   -- المطلوب دفعه باللينك
  status text not null default 'awaiting_payment', -- awaiting_payment, confirmed, done, cancelled
  created_at timestamptz not null default now()
);

create table payment_links (       -- لينكات زبوني
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references bookings(id),
  provider_id uuid references providers(id),     -- لو مقدم الخدمة بيسدد نسبته
  amount numeric(12,2) not null,
  currency text not null default 'EGP',
  url text,
  status text not null default 'sent' check (status in ('sent','paid','expired')),
  paid_at timestamptz
);

create table commission_ledger (   -- حساب مقدم الخدمة مع مضمونة
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references providers(id),
  order_id uuid references orders(id),
  ride_id uuid references rides(id),
  booking_id uuid references bookings(id),
  amount numeric(12,2) not null,
  status text not null default 'due' check (status in ('due','paid')),
  payment_link_id uuid references payment_links(id),
  created_at timestamptz not null default now()
);

-- ───────────── الدليل والأماكن ─────────────
create table place_categories (
  code text primary key,           -- sight, restaurant, cafe, shop, fun, pharmacy, exchange, telecom, hospital ...
  name jsonb not null, icon text, sort int not null default 0
);

create table places (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references cities(id),
  category_code text not null references place_categories(code),
  provider_id uuid references providers(id),   -- لو المكان بيستقبل طلبات أو حجز
  name jsonb not null, description jsonb,
  lat double precision not null, lng double precision not null,
  address jsonb, phone text, hours jsonb, image_path text,
  is_active boolean not null default true
);

create table guide_cards (         -- أسعار الصرف، باقات الموبايل، أرقام الطوارئ...
  id uuid primary key default gen_random_uuid(),
  city_id uuid references cities(id),
  kind text not null,              -- exchange_rate, mobile_plan, emergency, tip
  title jsonb not null, body jsonb, data jsonb,
  sort int not null default 0,
  is_active boolean not null default true
);

-- ───────────── الشات (مضمونة بتراجع كل المحادثات) ─────────────
create table conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references users(id),
  provider_id uuid references providers(id),   -- null = محادثة مع المارد
  order_id uuid references orders(id),
  ride_id uuid references rides(id),
  booking_id uuid references bookings(id),
  created_at timestamptz not null default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender text not null check (sender in ('customer','provider','marid','staff')),
  sender_id uuid,
  body text not null,
  language_code text references languages(code),
  created_at timestamptz not null default now()
);

-- ───────────── الأمان ─────────────
-- كل الجداول مقفولة افتراضياً (RLS شغال ومن غير سياسات) لحد ما السياسات تتكتب في ملف تاني.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = current_schema() loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- ───────────── بيانات البداية ─────────────
insert into languages (code, name, dir, sort) values
  ('ar','العربية','rtl',1),('en','English','ltr',2),('ru','Русский','ltr',3),('uk','Українська','ltr',4),
  ('it','Italiano','ltr',5),('de','Deutsch','ltr',6),('pl','Polski','ltr',7),('zh','中文','ltr',8),('ja','日本語','ltr',9);

insert into cities (slug, name) values
  ('sharm-el-sheikh', '{"ar":"شرم الشيخ","en":"Sharm El Sheikh","ru":"Шарм-эль-Шейх"}');

insert into services (code, name, sort, payment) values
  ('ride',      '{"ar":"مشوار","en":"Ride"}', 1, 'cash'),
  ('shop_trip', '{"ar":"توصيلة للمحل","en":"Shop trip"}', 2, 'cash'),
  ('food',      '{"ar":"مطاعم","en":"Restaurants"}', 3, 'cash'),
  ('mart',      '{"ar":"مارت","en":"Mart"}', 4, 'cash'),
  ('pharmacy',  '{"ar":"صيدلية","en":"Pharmacy"}', 5, 'cash'),
  ('trips',     '{"ar":"رحلات وسهرات","en":"Trips & nights"}', 6, 'link_commission');

insert into settings (key, value) values
  ('soft_opening', 'true'),
  ('brand_tagline', '{"ar":"مضمونة فكرة ابتدت في القاهرة، واخترنا شرم الشيخ للانطلاق"}'),
  ('shop_trip_fee_usd', '5'),
  ('taxi_flag_egp', '32'),
  ('taxi_per_km_egp', '15.5');

insert into document_requirements (provider_kind, code, name, is_required, blocks_activation, sort) values
  ('driver','basic_info',      '{"ar":"البيانات الأساسية"}', true, true, 1),
  ('driver','driving_license', '{"ar":"رخصة القيادة"}', true, true, 2),
  ('driver','national_id',     '{"ar":"بطاقة الرقم القومي"}', true, true, 3),
  ('driver','vehicle_info',    '{"ar":"بيانات العربية"}', true, true, 4),
  ('driver','car_license',     '{"ar":"رخصة العربية"}', true, true, 5),
  ('driver','criminal_record', '{"ar":"صحيفة الحالة الجنائية"}', true, false, 6);

commit;
