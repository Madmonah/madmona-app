begin;
-- تقييمات الأماكن + رفع صور وفيديو من المستخدمين ومقدمي الخدمة.
-- كل تقييم أو ملف بيدخل «منتظر مراجعة» ومضمونة هي اللي توافق عليه قبل ما يظهر.

create table sharm.place_reviews (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references sharm.places(id) on delete cascade,
  user_id uuid not null references sharm.users(id),
  rating int not null check (rating between 1 and 5),
  body jsonb,                       -- {"ru": "النص بلغة كاتبه"} والمحرك يترجمه لباقي اللغات
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references sharm.users(id),
  created_at timestamptz not null default now(),
  unique (place_id, user_id)
);

create table sharm.place_media (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references sharm.places(id) on delete cascade,
  user_id uuid references sharm.users(id),
  provider_id uuid references sharm.providers(id),
  kind text not null check (kind in ('photo','video','youtube','street')),
  storage_path text,                -- ملف مرفوع في مخزن place-media
  external_url text,                -- لينك يوتيوب أو صورة من مصدر مفتوح
  source text not null default 'user',   -- user, provider, flickr, wikimedia, mapillary, madmona
  license text, author text,
  caption jsonb,
  lat double precision, lng double precision,   -- للقطات الشارع
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references sharm.users(id),
  created_at timestamptz not null default now(),
  check (storage_path is not null or external_url is not null)
);
create index place_media_place on sharm.place_media (place_id, status);
create index place_reviews_place on sharm.place_reviews (place_id, status);

alter table sharm.place_reviews enable row level security;
alter table sharm.place_media enable row level security;

-- متوسط التقييم على المكان (المعتمد بس)
alter table sharm.places add column if not exists rating_avg numeric(3,2), add column if not exists rating_count int not null default 0;
create function sharm.refresh_place_rating() returns trigger
language plpgsql security definer set search_path = sharm as $$
declare pid uuid := coalesce(new.place_id, old.place_id);
begin
  update places p set
    rating_avg = (select round(avg(rating)::numeric, 2) from place_reviews r where r.place_id = pid and r.status = 'approved'),
    rating_count = (select count(*) from place_reviews r where r.place_id = pid and r.status = 'approved')
  where p.id = pid;
  return null;
end $$;
create trigger place_reviews_rating after insert or update or delete on sharm.place_reviews
  for each row execute function sharm.refresh_place_rating();

-- التقييمات ووصف الصور بتتترجم بنفس المحرك
create trigger translate_place_reviews after insert or update of body on sharm.place_reviews
  for each row execute function sharm.enqueue_translations('id', 'body');
create trigger translate_place_media after insert or update of caption on sharm.place_media
  for each row execute function sharm.enqueue_translations('id', 'caption');

-- مخزن الملفات المرفوعة (خاص؛ العرض بيتم بعد الموافقة)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('place-media', 'place-media', false, 104857600, array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime'])
on conflict (id) do nothing;

commit;
