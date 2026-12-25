-- «شير واكسب» بقى مربوط بالتليفون نفسه مش بالرقم: كل متصفح/تليفون ليه رقم تعريفي ثابت (سيريال) بيتولد أول مرة.
-- أول ما حد يفتح لينك أو يصوّر كود من تليفونه، التليفون ده بيتسجل على صاحب الكود (مرة واحدة ولأول كود بس).
-- أي حساب مقدم خدمة أو أول طلب يطلع من التليفون ده بيتحسب لصاحب الكود. تليفون صاحب الكود نفسه مايتحسبش له.

create table if not exists sharm.referral_devices (
  device_id text primary key,
  referrer_id uuid not null references sharm.referrers(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table sharm.referral_devices enable row level security;
create index if not exists referral_devices_referrer on sharm.referral_devices (referrer_id);
alter table sharm.referrers add column if not exists device_id text;

create or replace function sharm.ok_device(p text) returns boolean language sql immutable as $$ select coalesce(p ~ '^[A-Za-z0-9-]{16,64}$', false) $$;

drop function if exists public.sharm_referrer_join(text, text);
create or replace function public.sharm_referrer_join(p_name text, p_phone text, p_device text default null) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare ph text := norm_phone(p_phone); r referrers; c text; dev text := case when ok_device(p_device) then p_device end;
begin
  if btrim(coalesce(p_name, '')) = '' then raise exception 'name_required'; end if;
  select * into r from referrers where phone = ph;
  if not found then
    loop
      c := upper(substr(md5(random()::text || ph || clock_timestamp()::text), 1, 6));
      exit when not exists (select 1 from referrers x where x.code = c);
    end loop;
    insert into referrers (code, name, phone, device_id) values (c, btrim(p_name), ph, dev) returning * into r;
  elsif r.device_id is null and dev is not null then
    update referrers set device_id = dev where id = r.id;
  end if;
  -- تليفون صاحب الكود مايفضلش متسجل على كوده هو
  if dev is not null then delete from referral_devices where device_id = dev and referrer_id = r.id; end if;
  return jsonb_build_object('code', r.code, 'name', r.name);
end $$;

-- التليفون فتح لينك/كود: يتسجل على صاحب الكود لو مش متسجل على حد قبل كده
create or replace function public.sharm_ref_open(p_code text, p_device text) returns boolean
language plpgsql security definer set search_path = sharm as $$
declare r referrers; n int;
begin
  if not ok_device(p_device) then return false; end if;
  select * into r from referrers where code = upper(btrim(coalesce(p_code, '')));
  if not found or r.device_id = p_device then return false; end if;
  insert into referral_devices (device_id, referrer_id) values (p_device, r.id) on conflict (device_id) do nothing;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- أول طلب من تليفون متسجل: الزبون يتحسب لصاحب الكود (زبون جديد بس، والشهر يبدأ من دلوقتي)
drop function if exists public.sharm_ref_attach(text, text);
create or replace function public.sharm_ref_attach(p_device text, p_phone text) returns boolean
language plpgsql security definer set search_path = sharm as $$
declare d referral_devices; r referrers; ph text;
begin
  select * into d from referral_devices where device_id = p_device;
  if not found then return false; end if;
  select * into r from referrers where id = d.referrer_id;
  begin ph := norm_phone(p_phone); exception when others then return false; end;
  if ph = r.phone then return false; end if;
  update users set referred_by = r.id, referred_at = now()
   where phone = ph and referred_by is null and created_at > d.created_at - interval '10 minutes';
  return found;
end $$;

create or replace function public.sharm_referrer_stats(p_code text, p_phone text) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
declare r referrers;
begin
  select * into r from referrers where code = upper(btrim(p_code)) and phone = norm_phone(p_phone);
  if not found then raise exception 'not_found'; end if;
  return jsonb_build_object(
    'code', r.code, 'name', r.name,
    'percent', (select (value #>> '{}')::numeric from settings where key = 'referral_percent'),
    'days', (select (value #>> '{}')::int from settings where key = 'referral_days'),
    'devices', (select count(*) from referral_devices where referrer_id = r.id),
    'providers', (select count(*) from providers where referred_by = r.id),
    'customers', (select count(*) from users where referred_by = r.id),
    'totals', (select coalesce(jsonb_agg(jsonb_build_object('status', status, 'currency', currency, 'amount', amount)), '[]'::jsonb)
                 from (select status, currency, sum(amount) as amount from referral_earnings where referrer_id = r.id group by 1, 2) s));
end $$;

-- تسجيل مقدم الخدمة: بيتحسب لصاحب الكود لو التسجيل طالع من تليفون متسجل عليه
create or replace function public.sharm_signup(p_kind text, p_data jsonb) returns uuid
language plpgsql security definer set search_path = sharm as $$
declare em text := lower(auth.jwt() ->> 'email'); pid uuid; missing text; nm jsonb; ph text; d jsonb := coalesce(p_data, '{}'::jsonb) - 'ref' - 'device';
        la float8 := nullif(d ->> 'lat', '')::float8; lo float8 := nullif(d ->> 'lng', '')::float8;
        auto boolean := coalesce((select (value #>> '{}')::boolean from settings where key = 'signup_auto_activate'), false);
        ref uuid;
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
    select r.id into ref from referral_devices rd join referrers r on r.id = rd.referrer_id
     where rd.device_id = p_data ->> 'device' and r.phone <> ph;
    insert into providers (city_id, kind, name, phone, lat, lng, address, status, owner_email, profile, delivery_mode, referred_by, referred_at)
    values ((select id from cities where slug = 'sharm-el-sheikh'), p_kind, nm, ph, la, lo,
            case when d ? 'address' then jsonb_build_object('text', d ->> 'address') end,
            case when auto then 'active' else 'pending' end, em, d,
            case when d ->> 'delivery' = 'madmona' then 'madmona' else 'store' end,
            ref, case when ref is not null then now() end)
    returning id into pid;
  else
    update providers set name = nm, phone = ph, lat = coalesce(la, lat), lng = coalesce(lo, lng),
           address = case when d ? 'address' then jsonb_build_object('text', d ->> 'address') else address end,
           profile = profile || d,
           delivery_mode = case when d ->> 'delivery' in ('store','madmona') then d ->> 'delivery' else delivery_mode end
     where id = pid;
  end if;
  if p_kind = 'driver' then
    delete from vehicles where provider_id = pid;
    insert into vehicles (provider_id, class, make, model, color, plate, seats)
    select pid, coalesce(nullif(x ->> 'vehicle_class', ''), 'car'), x ->> 'make',
           nullif(btrim(coalesce(x ->> 'model', '') || ' ' || coalesce(x ->> 'year', '')), ''), x ->> 'color', x ->> 'plate', nullif(x ->> 'seats', '')::int
    from (select profile as x from providers where id = pid) s;
  end if;
  return pid;
end $$;

insert into sharm.translations (key, language_code, value) values
('share_half','ar',$s$ليك نص عمولة مضمونة على أي شخص يتضاف عن طريقك، لمدة {d} يوم.$s$),
('share_half','en',$s$You get half of Madmona's commission on everyone added through you, for {d} days.$s$),
('share_half','ru',$s$Вы получаете половину комиссии Madmona за каждого, кто добавился через вас, в течение {d} дней.$s$),
('share_half','uk',$s$Ви отримуєте половину комісії Madmona за кожного, хто додався через вас, протягом {d} днів.$s$),
('share_half','it',$s$Ricevi metà della commissione di Madmona su ogni persona aggiunta tramite te, per {d} giorni.$s$),
('share_half','de',$s$Du bekommst die Hälfte der Madmona-Provision für jede Person, die über dich dazukommt, {d} Tage lang.$s$),
('share_half','pl',$s$Dostajesz połowę prowizji Madmona za każdą osobę dodaną przez ciebie, przez {d} dni.$s$),
('share_half','zh',$s$通过你加入的每个人，你可获得 Madmona 佣金的一半，为期 {d} 天。$s$),
('share_half','ja',$s$あなたの紹介で追加された人について、Madmona の手数料の半分を {d} 日間受け取れます。$s$),
('share_device_note','ar',$s$الربط بتليفونه نفسه مش برقمه: أول ما يفتح اللينك أو يصوّر الكود من تليفونه بيتسجل عليك.$s$),
('share_device_note','en',$s$It is tied to their phone itself, not their number: once they open your link or scan your code on their phone, it is linked to you.$s$),
('share_device_note','ru',$s$Привязка идёт к самому телефону, а не к номеру: как только человек откроет вашу ссылку или отсканирует код со своего телефона, он закрепляется за вами.$s$),
('share_device_note','uk',$s$Прив'язка йде до самого телефона, а не до номера: щойно людина відкриє ваше посилання або відсканує код зі свого телефона, вона закріплюється за вами.$s$),
('share_device_note','it',$s$Il collegamento è con il telefono stesso, non con il numero: appena apre il tuo link o inquadra il tuo codice dal suo telefono, viene collegato a te.$s$),
('share_device_note','de',$s$Verknüpft wird das Telefon selbst, nicht die Nummer: Sobald jemand deinen Link öffnet oder deinen Code mit seinem Telefon scannt, wird er dir zugeordnet.$s$),
('share_device_note','pl',$s$Powiązanie dotyczy samego telefonu, a nie numeru: gdy tylko ktoś otworzy twój link lub zeskanuje kod swoim telefonem, zostaje przypisany do ciebie.$s$),
('share_device_note','zh',$s$绑定的是对方的手机本身，而不是号码：对方用手机打开你的链接或扫描你的二维码后，即归到你名下。$s$),
('share_device_note','ja',$s$紐づくのは電話番号ではなく端末そのものです。相手が自分のスマホでリンクを開くかコードを読み取ると、あなたに紐づきます。$s$),
('share_devices','ar',$s$تليفونات اتضافت عن طريقك$s$),
('share_devices','en',$s$Phones added through you$s$),
('share_devices','ru',$s$Телефонов добавлено через вас$s$),
('share_devices','uk',$s$Телефонів додано через вас$s$),
('share_devices','it',$s$Telefoni aggiunti tramite te$s$),
('share_devices','de',$s$Über dich hinzugefügte Telefone$s$),
('share_devices','pl',$s$Telefony dodane przez ciebie$s$),
('share_devices','zh',$s$通过你添加的手机$s$),
('share_devices','ja',$s$あなた経由で追加された端末$s$)
on conflict (key, language_code) do update set value = excluded.value;
