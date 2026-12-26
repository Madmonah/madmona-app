-- إشعارات الموبايل للزبون: لما المحل/السواق/صاحب العرض يغيّر حالة طلبه (اتأكد، في الطريق، اتسلّم، اعتذر...) أو سواق يعرض سعر.
-- الزبون مالوش حساب، فالاشتراك مربوط برقم تليفونه. كل حالة بتتبعت مرة واحدة بس، وبلغة الزبون.

create table if not exists sharm.customer_push (
  endpoint text primary key,
  phone text not null,
  p256dh text not null,
  auth text not null,
  lang text,
  created_at timestamptz not null default now()
);
alter table sharm.customer_push enable row level security;
create index if not exists customer_push_phone on sharm.customer_push (phone);
alter table sharm.orders add column if not exists cust_notified text;
alter table sharm.rides add column if not exists cust_notified text;
alter table sharm.rental_bookings add column if not exists cust_notified text;

create or replace function public.sharm_push_subscribe_customer(p_phone text, p_endpoint text, p_p256dh text, p_auth text, p_lang text) returns void
language plpgsql security definer set search_path = sharm as $$
declare ph text;
begin
  begin ph := norm_phone(p_phone); exception when others then raise exception 'phone_invalid'; end;
  if p_endpoint !~ '^https://' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then raise exception 'bad_subscription'; end if;
  insert into customer_push (endpoint, phone, p256dh, auth, lang) values (p_endpoint, ph, p_p256dh, p_auth, (select code from languages where code = p_lang))
  on conflict (endpoint) do update set phone = excluded.phone, p256dh = excluded.p256dh, auth = excluded.auth, lang = coalesce(excluded.lang, customer_push.lang);
end $$;

create or replace function public.sharm_push_remove_customer(p_endpoint text) returns void
language sql security definer set search_path = sharm as $$ delete from customer_push where endpoint = p_endpoint $$;
revoke execute on function public.sharm_push_remove_customer(text) from public, anon, authenticated;
grant execute on function public.sharm_push_remove_customer(text) to service_role;

-- بيرجع الإشعار لكل موبايل مشترك للزبون صاحب الطلب، بلغته، ومرة واحدة لكل حالة
create or replace function public.sharm_push_claim_customer(p_kind text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare o orders; r rides; b rental_bookings; ph text; k text; cd text; url text; mark text; n int;
begin
  if p_kind = 'ride' then
    select * into r from rides where id = p_id;
    if not found then return null; end if;
    if r.order_id is not null then p_kind := 'order'; p_id := r.order_id;
    else
      if r.status = 'searching' then
        select count(*) into n from ride_offers where ride_id = r.id;
        if n = 0 then return null; end if;
        mark := 'offers:' || n; k := 'driver_offers';
      else mark := r.status; k := 'rs_' || r.status; end if;
      update rides set cust_notified = mark where id = r.id and cust_notified is distinct from mark;
      if not found then return null; end if;
      ph := r.customer_phone; cd := r.code; url := '/map';
    end if;
  end if;
  if p_kind = 'order' then
    select * into o from orders where id = p_id;
    if not found or o.status = 'new' then return null; end if;
    update orders set cust_notified = o.status where id = o.id and cust_notified is distinct from o.status;
    if not found then return null; end if;
    ph := o.customer_phone; cd := o.code; k := 'st_' || o.status;
    url := case when (select kind from providers where id = o.provider_id) = 'pharmacy' then '/pharmacy' else '/mart' end;
  elsif p_kind = 'rental' then
    select * into b from rental_bookings where id = p_id;
    if not found or b.status = 'new' then return null; end if;
    update rental_bookings set cust_notified = b.status where id = b.id and cust_notified is distinct from b.status;
    if not found then return null; end if;
    ph := b.customer_phone; cd := b.code; k := 'bs_' || b.status;
    url := case b.service_code when 'car_rental' then '/cars' when 'trips' then '/trips' when 'food' then '/food' else '/stays' end;
  end if;
  if ph is null then return null; end if;
  return jsonb_build_object('url', url, 'subs', (
    select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
        'title', coalesce((select value from translations where key = 'brand' and language_code = coalesce(s.lang, 'en')), 'Madmona') || coalesce(' · ' || cd, ''),
        'body', coalesce((select value from translations where key = k and language_code = coalesce(s.lang, 'en')),
                         (select value from translations where key = k and language_code = 'en'), k))), '[]'::jsonb)
      from customer_push s where s.phone = ph));
end $$;
revoke execute on function public.sharm_push_claim_customer(text, uuid) from public, anon, authenticated;
grant execute on function public.sharm_push_claim_customer(text, uuid) to service_role;

insert into sharm.translations (key, language_code, value) values
('notify_enable','ar',$s$فعّل الإشعارات عشان نبلغك أول ما طلبك يتأكد$s$),
('notify_enable','en',$s$Turn on notifications so we tell you the moment your order is confirmed$s$),
('notify_enable','ru',$s$Включите уведомления, и мы сообщим, как только заказ подтвердят$s$),
('notify_enable','uk',$s$Увімкніть сповіщення, і ми повідомимо, щойно замовлення підтвердять$s$),
('notify_enable','it',$s$Attiva le notifiche: ti avvisiamo appena l'ordine è confermato$s$),
('notify_enable','de',$s$Benachrichtigungen einschalten: wir melden uns, sobald deine Bestellung bestätigt ist$s$),
('notify_enable','pl',$s$Włącz powiadomienia, a damy znać, gdy zamówienie zostanie potwierdzone$s$),
('notify_enable','zh',$s$开启通知，订单一确认我们就告诉你$s$),
('notify_enable','ja',$s$通知をオンにすると、注文が確定次第お知らせします$s$),
('notify_on','ar',$s$الإشعارات شغالة. هنبلغك بأي جديد في طلبك.$s$),
('notify_on','en',$s$Notifications are on. We will tell you about any update to your order.$s$),
('notify_on','ru',$s$Уведомления включены. Сообщим о любых изменениях заказа.$s$),
('notify_on','uk',$s$Сповіщення увімкнено. Повідомимо про будь-які зміни замовлення.$s$),
('notify_on','it',$s$Notifiche attive. Ti avvisiamo di ogni aggiornamento dell'ordine.$s$),
('notify_on','de',$s$Benachrichtigungen sind an. Wir melden jede Änderung deiner Bestellung.$s$),
('notify_on','pl',$s$Powiadomienia włączone. Damy znać o każdej zmianie zamówienia.$s$),
('notify_on','zh',$s$通知已开启，订单有任何更新都会告诉你。$s$),
('notify_on','ja',$s$通知はオンです。注文の更新をお知らせします。$s$),
('notify_denied','ar',$s$الإشعارات مقفولة من إعدادات المتصفح. افتحها للموقع ده عشان نبلغك.$s$),
('notify_denied','en',$s$Notifications are blocked in the browser settings. Allow them for this site so we can reach you.$s$),
('notify_denied','ru',$s$Уведомления заблокированы в настройках браузера. Разрешите их для этого сайта.$s$),
('notify_denied','uk',$s$Сповіщення заблоковано в налаштуваннях браузера. Дозвольте їх для цього сайту.$s$),
('notify_denied','it',$s$Le notifiche sono bloccate nelle impostazioni del browser. Consentile per questo sito.$s$),
('notify_denied','de',$s$Benachrichtigungen sind im Browser blockiert. Erlaube sie für diese Seite.$s$),
('notify_denied','pl',$s$Powiadomienia są zablokowane w ustawieniach przeglądarki. Zezwól na nie dla tej strony.$s$),
('notify_denied','zh',$s$浏览器设置中已屏蔽通知，请为本网站开启。$s$),
('notify_denied','ja',$s$ブラウザの設定で通知がブロックされています。このサイトの通知を許可してください。$s$),
('notify_ios','ar',$s$على الآيفون: ضيف التطبيق للشاشة الرئيسية من تاب «التطبيق» وافتحه من هناك عشان الإشعارات تشتغل.$s$),
('notify_ios','en',$s$On iPhone: add the app to your Home Screen from the App tab and open it from there for notifications to work.$s$),
('notify_ios','ru',$s$На iPhone: добавьте приложение на экран «Домой» во вкладке «Приложение» и откройте его оттуда.$s$),
('notify_ios','uk',$s$На iPhone: додайте застосунок на початковий екран у вкладці «Застосунок» і відкрийте його звідти.$s$),
('notify_ios','it',$s$Su iPhone: aggiungi l'app alla schermata Home dalla scheda App e aprila da lì.$s$),
('notify_ios','de',$s$Auf dem iPhone: App über den Tab „App“ zum Home-Bildschirm hinzufügen und von dort öffnen.$s$),
('notify_ios','pl',$s$Na iPhonie: dodaj aplikację do ekranu początkowego w zakładce Aplikacja i otwórz ją stamtąd.$s$),
('notify_ios','zh',$s$iPhone 用户：在“应用”页把应用添加到主屏幕，并从那里打开，通知才会生效。$s$),
('notify_ios','ja',$s$iPhone：「アプリ」タブからホーム画面に追加し、そこから開くと通知が使えます。$s$)
on conflict (key, language_code) do update set value = excluded.value;
