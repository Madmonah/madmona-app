-- «شير واكسب»: أي حد ياخد كود ويشيّر اللينك أو الـQR. اللي ييجي من لينكه (مقدم خدمة يسجّل، أو زبون يطلب)
-- بيتسجل عليه، وصاحب الكود ياخد نسبة (referral_percent، 50%) من عمولة مضمونة عليه لمدة (referral_days، 30 يوم).
-- الأرباح بتتسجل «مستنية» مع العمولة، وتبقى «مستحقة» لما مضمونة تحصّل العمولة فعلاً، وبعدها الأدمن يعلّمها «اتدفعت».

insert into sharm.settings (key, value) values ('referral_percent', '50'), ('referral_days', '30') on conflict (key) do nothing;

create table if not exists sharm.referrers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  phone text not null unique,
  created_at timestamptz not null default now()
);
alter table sharm.referrers enable row level security;
alter table sharm.providers add column if not exists referred_by uuid references sharm.referrers(id), add column if not exists referred_at timestamptz;
alter table sharm.users add column if not exists referred_by uuid references sharm.referrers(id), add column if not exists referred_at timestamptz;

create table if not exists sharm.referral_earnings (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references sharm.referrers(id),
  ledger_id uuid not null unique references sharm.commission_ledger(id) on delete cascade,
  source text not null check (source in ('provider', 'customer')),
  amount numeric(12,2) not null,
  currency text not null default 'EGP',
  status text not null default 'pending' check (status in ('pending', 'due', 'paid')),
  paid_at timestamptz,
  paid_ref text,
  created_at timestamptz not null default now()
);
alter table sharm.referral_earnings enable row level security;
create index if not exists referral_earnings_referrer on sharm.referral_earnings (referrer_id, status);

-- أي حد ياخد كود باسمه ورقمه. نفس الرقم بيرجّع نفس الكود.
create or replace function public.sharm_referrer_join(p_name text, p_phone text) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare ph text := norm_phone(p_phone); r referrers; c text;
begin
  if btrim(coalesce(p_name, '')) = '' then raise exception 'name_required'; end if;
  select * into r from referrers where phone = ph;
  if not found then
    loop
      c := upper(substr(md5(random()::text || ph || clock_timestamp()::text), 1, 6));
      exit when not exists (select 1 from referrers where code = c);
    end loop;
    insert into referrers (code, name, phone) values (c, btrim(p_name), ph) returning * into r;
  end if;
  return jsonb_build_object('code', r.code, 'name', r.name);
end $$;

-- أرقام صاحب الكود (لازم الكود والرقم مع بعض)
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
    'providers', (select count(*) from providers where referred_by = r.id),
    'customers', (select count(*) from users where referred_by = r.id),
    'totals', (select coalesce(jsonb_agg(jsonb_build_object('status', status, 'currency', currency, 'amount', amount)), '[]'::jsonb)
                 from (select status, currency, sum(amount) as amount from referral_earnings where referrer_id = r.id group by 1, 2) s));
end $$;

-- زبون جديد جه من لينك: بيتسجل على صاحب الكود مع أول طلب (مرة واحدة، ومش على نفسه)
create or replace function public.sharm_ref_attach(p_code text, p_phone text) returns boolean
language plpgsql security definer set search_path = sharm as $$
declare r referrers; ph text;
begin
  select * into r from referrers where code = upper(btrim(coalesce(p_code, '')));
  if not found then return false; end if;
  begin ph := norm_phone(p_phone); exception when others then return false; end;
  if ph = r.phone then return false; end if;
  update users set referred_by = r.id, referred_at = now()
   where phone = ph and referred_by is null and created_at > now() - interval '1 day';
  return found;
end $$;

-- مقدم الخدمة الجديد اللي جه من لينك بيتسجل على صاحب الكود وقت التسجيل
create or replace function public.sharm_signup(p_kind text, p_data jsonb) returns uuid
language plpgsql security definer set search_path = sharm as $$
declare em text := lower(auth.jwt() ->> 'email'); pid uuid; missing text; nm jsonb; ph text; d jsonb := coalesce(p_data, '{}'::jsonb) - 'ref';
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
    select id into ref from referrers where code = upper(btrim(coalesce(p_data ->> 'ref', ''))) and phone <> ph;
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

-- مع كل عمولة تتسجل: نصيب صاحب الكود (مقدم الخدمة الأول، وإلا الزبون)، جوه المدة
create or replace function sharm.referral_on_commission() returns trigger
language plpgsql security definer set search_path = sharm as $$
declare pct numeric := coalesce((select (value #>> '{}')::numeric from settings where key = 'referral_percent'), 0);
        days int := coalesce((select (value #>> '{}')::int from settings where key = 'referral_days'), 30);
        ref uuid; src text; cust uuid;
begin
  if pct <= 0 or new.amount <= 0 then return new; end if;
  select referred_by into ref from providers where id = new.provider_id and referred_by is not null and referred_at > now() - make_interval(days => days);
  if ref is not null then src := 'provider';
  else
    if new.order_id is not null then select customer_id into cust from orders where id = new.order_id;
    elsif new.ride_id is not null then select customer_id into cust from rides where id = new.ride_id; end if;
    select referred_by into ref from users where id = cust and referred_by is not null and referred_at > now() - make_interval(days => days);
    if ref is not null then src := 'customer'; end if;
  end if;
  if ref is not null then
    insert into referral_earnings (referrer_id, ledger_id, source, amount, currency)
    values (ref, new.id, src, round(new.amount * pct / 100, 2), new.currency) on conflict (ledger_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists referral_on_commission on sharm.commission_ledger;
create trigger referral_on_commission after insert on sharm.commission_ledger for each row execute function sharm.referral_on_commission();

-- لما مضمونة تحصّل العمولة، نصيب صاحب الكود يبقى «مستحق»
create or replace function public.sharm_admin_mark_commission_paid(p_provider uuid, p_currency text, p_ref text) returns numeric
language plpgsql security definer set search_path = sharm as $$
declare total numeric;
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  with u as (
    update commission_ledger set status = 'paid', paid_at = now(), paid_ref = nullif(btrim(coalesce(p_ref, '')), '')
     where provider_id = p_provider and currency = p_currency and status = 'due'
    returning id, amount),
  e as (update referral_earnings set status = 'due' where status = 'pending' and ledger_id in (select id from u) returning 1)
  select coalesce(sum(amount), 0) into total from u;
  return total;
end $$;

create or replace function public.sharm_admin_referrals() returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x order by (x ->> 'due')::numeric desc, (x ->> 'pending')::numeric desc), '[]'::jsonb) from (
    select jsonb_build_object('referrer_id', r.id, 'name', r.name, 'phone', r.phone, 'code', r.code, 'currency', coalesce(e.currency, 'EGP'),
      'providers', (select count(*) from providers p where p.referred_by = r.id),
      'customers', (select count(*) from users u where u.referred_by = r.id),
      'pending', coalesce(sum(e.amount) filter (where e.status = 'pending'), 0),
      'due', coalesce(sum(e.amount) filter (where e.status = 'due'), 0),
      'paid', coalesce(sum(e.amount) filter (where e.status = 'paid'), 0)) as x
    from referrers r left join referral_earnings e on e.referrer_id = r.id
    group by r.id, r.name, r.phone, r.code, e.currency) s);
end $$;

create or replace function public.sharm_admin_pay_referral(p_referrer uuid, p_currency text, p_ref text) returns numeric
language plpgsql security definer set search_path = sharm as $$
declare total numeric;
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  with u as (
    update referral_earnings set status = 'paid', paid_at = now(), paid_ref = nullif(btrim(coalesce(p_ref, '')), '')
     where referrer_id = p_referrer and currency = p_currency and status = 'due' returning amount)
  select coalesce(sum(amount), 0) into total from u;
  return total;
end $$;

-- إعدادات الشير في لوحة الأدمن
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
                  where key in ('docs_after_orders','shop_trip_fee_usd','taxi_flag_egp','taxi_per_km_egp','signup_auto_activate','soft_opening','driver_search_minutes','referral_percent','referral_days')));
end $$;

create or replace function public.sharm_admin_set_setting(p_key text, p_value text) returns void
language plpgsql security definer set search_path = sharm as $$
declare v jsonb; n numeric;
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_key in ('signup_auto_activate','soft_opening') then
    if p_value not in ('true','false') then raise exception 'bad_value'; end if;
    v := to_jsonb(p_value = 'true');
  elsif p_key in ('docs_after_orders','shop_trip_fee_usd','taxi_flag_egp','taxi_per_km_egp','driver_search_minutes','referral_percent','referral_days') then
    begin n := p_value::numeric; exception when others then raise exception 'bad_value'; end;
    if n < 0 or (p_key = 'referral_percent' and n > 100)
       or (p_key in ('docs_after_orders','driver_search_minutes','referral_days') and n <> trunc(n)) then raise exception 'bad_value'; end if;
    v := to_jsonb(n);
  else
    raise exception 'bad_key';
  end if;
  insert into settings (key, value) values (p_key, v)
  on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;

-- نسبة ومدة الشير للصفحة العامة
create or replace function public.sharm_fares() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from settings
   where key in ('shop_trip_fee_usd', 'taxi_flag_egp', 'taxi_per_km_egp', 'docs_after_orders', 'referral_percent', 'referral_days');
$$;

-- الأكتر زيارة: أماكن ليها صورة حقيقية بس، عشان مفيش كارت من غير صورة
create or replace function public.sharm_trending(p_limit integer default 12) returns jsonb
language sql stable security definer set search_path = sharm as $$
  with v as (select place_id, sum(views) as n from place_views where day > current_date - 7 group by 1)
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select jsonb_strip_nulls(jsonb_build_object(
      'id', p.id, 'c', p.category_code, 'n', p.name, 'lat', p.lat, 'lng', p.lng, 'free', p.is_free,
      'img', coalesce(p.media -> 'photos' -> 0 ->> 'url', p.media -> 'website_preview' ->> 'image'),
      'v', coalesce(v.n, 0))) as x
    from places p left join v on v.place_id = p.id
    where p.is_active and coalesce(p.media -> 'photos' -> 0 ->> 'url', p.media -> 'website_preview' ->> 'image') is not null
    order by coalesce(v.n, 0) desc, (p.is_free is true) desc, (p.category_code = 'sight') desc, (coalesce(p.media, '{}'::jsonb) ? 'photos') desc, p.description_reviewed desc, p.id
    limit least(greatest(p_limit, 1), 30)
  ) s;
$$;

grant execute on function public.sharm_referrer_join(text, text), public.sharm_referrer_stats(text, text), public.sharm_ref_attach(text, text),
  public.sharm_admin_referrals(), public.sharm_admin_pay_referral(uuid, text, text) to anon, authenticated;

-- النصوص (مترجمة في الشات). {p} النسبة و{d} عدد الأيام.
insert into sharm.translations (key, language_code, value)
select k.key, l.lang, l.vals ->> (k.ord::int - 1)
from unnest(array['share_cta','share_title','share_how','share_make','share_send','copy_link','copied','save_qr','share_people','share_pending','share_due','share_paid',
                  'install_tab','install_title','install_btn','install_ios','install_done','install_other','show_all','share_msg']) with ordinality as k(key, ord)
cross join (values
 ('ar', $j$["شير واكسب","شيّر مضمونة واكسب","تاخد {p}% من عمولة مضمونة على كل اللي ييجي من لينكك، لمدة {d} يوم من أول ما ينضم.","اعمل كود الشير بتاعي","ابعت اللينك","انسخ اللينك","اتنسخ","احفظ صورة الكود","اللي جم من لينكك","أرباح مستنية تحصيل العمولة","أرباح مستحقة ليك","اتدفعلك","التطبيق","نزّل تطبيق مضمونة","ثبّت التطبيق","على الآيفون: دوس زرار المشاركة في سفاري، وبعدها «إضافة إلى الشاشة الرئيسية».","التطبيق متثبت على الموبايل ده.","من قائمة المتصفح اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».","عرض الكل","مضمونة شرم الشيخ: مشاوير، سوبرماركت، صيدلية وخريطة المدينة."]$j$::jsonb),
 ('en', $j$["Share and earn","Share Madmona and earn","You get {p}% of Madmona's commission on everyone who joins from your link, for {d} days after they join.","Create my share code","Send the link","Copy link","Copied","Save the QR image","People who came from your link","Earnings waiting for the commission to be collected","Earnings due to you","Paid to you","App","Get the Madmona app","Install the app","On iPhone: tap the Share button in Safari, then \"Add to Home Screen\".","The app is installed on this phone.","From the browser menu choose \"Install app\" or \"Add to Home screen\".","Show all","Madmona Sharm El Sheikh: rides, supermarket, pharmacy and the city map."]$j$::jsonb),
 ('ru', $j$["Делись и зарабатывай","Поделитесь Madmona и зарабатывайте","Вы получаете {p}% комиссии Madmona со всех, кто пришёл по вашей ссылке, в течение {d} дней после их регистрации.","Создать мой код","Отправить ссылку","Скопировать ссылку","Скопировано","Сохранить QR-код","Кто пришёл по вашей ссылке","Доход, ожидающий получения комиссии","Доход к выплате","Выплачено вам","Приложение","Установите приложение Madmona","Установить приложение","На iPhone: нажмите «Поделиться» в Safari, затем «На экран Домой».","Приложение установлено на этом телефоне.","В меню браузера выберите «Установить приложение» или «Добавить на главный экран».","Показать все","Madmona Шарм-эль-Шейх: поездки, супермаркет, аптека и карта города."]$j$::jsonb),
 ('uk', $j$["Ділись і заробляй","Поділіться Madmona і заробляйте","Ви отримуєте {p}% комісії Madmona з усіх, хто прийшов за вашим посиланням, протягом {d} днів після їхньої реєстрації.","Створити мій код","Надіслати посилання","Скопіювати посилання","Скопійовано","Зберегти QR-код","Хто прийшов за вашим посиланням","Дохід, що очікує отримання комісії","Дохід до виплати","Виплачено вам","Застосунок","Встановіть застосунок Madmona","Встановити застосунок","На iPhone: натисніть «Поділитися» в Safari, потім «На початковий екран».","Застосунок встановлено на цьому телефоні.","У меню браузера оберіть «Встановити застосунок» або «Додати на головний екран».","Показати все","Madmona Шарм-ель-Шейх: поїздки, супермаркет, аптека і карта міста."]$j$::jsonb),
 ('it', $j$["Condividi e guadagna","Condividi Madmona e guadagna","Ricevi il {p}% della commissione di Madmona su chi arriva dal tuo link, per {d} giorni dalla sua iscrizione.","Crea il mio codice","Invia il link","Copia il link","Copiato","Salva il codice QR","Chi è arrivato dal tuo link","Guadagni in attesa dell’incasso della commissione","Guadagni che ti spettano","Pagato a te","App","Scarica l’app Madmona","Installa l’app","Su iPhone: tocca Condividi in Safari, poi «Aggiungi alla schermata Home».","L’app è installata su questo telefono.","Dal menu del browser scegli «Installa app» o «Aggiungi a schermata Home».","Mostra tutto","Madmona Sharm El Sheikh: corse, supermercato, farmacia e mappa della città."]$j$::jsonb),
 ('de', $j$["Teilen und verdienen","Madmona teilen und verdienen","Sie erhalten {p}% der Madmona-Provision für alle, die über Ihren Link kommen, {d} Tage lang ab deren Anmeldung.","Meinen Code erstellen","Link senden","Link kopieren","Kopiert","QR-Code speichern","Wer über Ihren Link kam","Einnahmen, die auf den Eingang der Provision warten","Ihnen zustehende Einnahmen","An Sie ausgezahlt","App","Die Madmona-App holen","App installieren","Auf dem iPhone: in Safari auf Teilen tippen, dann „Zum Home-Bildschirm“.","Die App ist auf diesem Telefon installiert.","Im Browsermenü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.","Alle anzeigen","Madmona Sharm El Sheikh: Fahrten, Supermarkt, Apotheke und Stadtplan."]$j$::jsonb),
 ('pl', $j$["Udostępnij i zarabiaj","Udostępnij Madmona i zarabiaj","Dostajesz {p}% prowizji Madmona od każdego, kto przyjdzie z Twojego linku, przez {d} dni od jego dołączenia.","Utwórz mój kod","Wyślij link","Kopiuj link","Skopiowano","Zapisz kod QR","Kto przyszedł z Twojego linku","Zarobki czekające na pobranie prowizji","Zarobki do wypłaty","Wypłacono Ci","Aplikacja","Pobierz aplikację Madmona","Zainstaluj aplikację","Na iPhonie: stuknij Udostępnij w Safari, potem „Do ekranu początkowego”.","Aplikacja jest zainstalowana na tym telefonie.","W menu przeglądarki wybierz „Zainstaluj aplikację” lub „Dodaj do ekranu głównego”.","Pokaż wszystko","Madmona Szarm el-Szejk: przejazdy, supermarket, apteka i mapa miasta."]$j$::jsonb),
 ('zh', $j$["分享赚钱","分享 Madmona 赚取收益","通过您的链接加入的每个人，在其加入后的 {d} 天内，您可获得 Madmona 佣金的 {p}%。","生成我的分享码","发送链接","复制链接","已复制","保存二维码","通过您的链接加入的人","等待佣金到账的收益","应付给您的收益","已支付给您","应用","获取 Madmona 应用","安装应用","iPhone：在 Safari 中点按“分享”，然后选择“添加到主屏幕”。","应用已安装在此手机上。","在浏览器菜单中选择“安装应用”或“添加到主屏幕”。","显示全部","Madmona 沙姆沙伊赫：出行、超市、药店和城市地图。"]$j$::jsonb),
 ('ja', $j$["シェアして稼ぐ","Madmonaをシェアして収益を得る","あなたのリンクから参加した人について、参加後{d}日間、Madmonaの手数料の{p}%を受け取れます。","自分のコードを作成","リンクを送る","リンクをコピー","コピーしました","QRコードを保存","あなたのリンクから参加した人","手数料の回収待ちの収益","お支払い予定の収益","支払い済み","アプリ","Madmonaアプリを入手","アプリをインストール","iPhone：Safariの共有ボタンをタップし、「ホーム画面に追加」を選びます。","このスマートフォンにインストール済みです。","ブラウザのメニューから「アプリをインストール」または「ホーム画面に追加」を選びます。","すべて表示","Madmona シャルム・エル・シェイク：送迎、スーパー、薬局、市内マップ。"]$j$::jsonb)
) as l(lang, vals)
on conflict (key, language_code) do update set value = excluded.value;
