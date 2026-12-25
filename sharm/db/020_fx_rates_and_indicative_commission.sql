-- (1) أسعار العملات: آخر سعر رسمي من البنك المركزي المصري بيتحفظ هنا، عشان لو موقع البنك ما ردّش
--     الواجهة تعرض آخر سعر محفوظ بدل ما تقع.
-- (2) نسب مضمونة الاسترشادية لكل خدمة (تتعدل من لوحة الأدمن).
-- (3) نصوص كارت أسعار العملات بالـ9 لغات (مترجمة في الشات).

create table if not exists sharm.fx_rates (
  code text primary key,
  buy numeric not null,            -- كام جنيه للوحدة (سعر الشراء)
  sell numeric,
  source text not null,            -- cbe = من جدول البنك المركزي، cross = محسوبة من دولار البنك المركزي وسعر العملة عالميًا
  as_of text,                      -- تاريخ التحديث زي ما البنك كاتبه
  fetched_at timestamptz not null default now()
);
alter table sharm.fx_rates enable row level security;

create or replace function public.sharm_fx_save(p_rates jsonb, p_as_of text) returns int
language plpgsql security definer set search_path = sharm as $$
declare n int;
begin
  insert into fx_rates (code, buy, sell, source, as_of, fetched_at)
  select upper(key), (value ->> 'buy')::numeric, nullif(value ->> 'sell', '')::numeric, coalesce(value ->> 'via', 'cbe'), p_as_of, now()
    from jsonb_each(p_rates) where (value ->> 'buy')::numeric > 0
  on conflict (code) do update set buy = excluded.buy, sell = excluded.sell, source = excluded.source, as_of = excluded.as_of, fetched_at = now();
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.sharm_fx_save(jsonb, text) from public, anon, authenticated;
grant execute on function public.sharm_fx_save(jsonb, text) to service_role;

create or replace function public.sharm_fx() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'as_of', (select as_of from fx_rates where code = 'USD'),
    'fetched_at', (select max(fetched_at) from fx_rates),
    'rates', coalesce((select jsonb_object_agg(code, jsonb_build_object('buy', buy, 'sell', sell, 'via', source)) from fx_rates), '{}'::jsonb));
$$;
grant execute on function public.sharm_fx() to anon, authenticated;

-- نسب استرشادية. دي أرقام بداية مش قرار نهائي، وبتتغير من «نسبة مضمونة لكل خدمة» في لوحة الأدمن.
insert into sharm.commission_rules (service_code, percent)
select v.code, v.pct from (values ('ride', 10), ('shop_trip', 10), ('delivery', 10), ('mart', 8), ('pharmacy', 5), ('food', 15), ('trips', 15)) as v(code, pct)
where exists (select 1 from sharm.services s where s.code = v.code)
  and not exists (select 1 from sharm.commission_rules r where r.service_code = v.code);

insert into sharm.translations (key, language_code, value)
select k.key, l.lang, l.vals ->> (k.ord::int - 1)
from unnest(array['rates_title','rates_cbe','rates_cross','rates_market','your_currency','buy','sell']) with ordinality as k(key, ord)
cross join (values
 ('ar', $j$["أسعار العملات النهارده","السعر الرسمي للبنك المركزي المصري","* محسوبة من سعر الدولار الرسمي وسعر العملة عالميًا","سعر السوق العالمي، مش سعر البنك المركزي","اعرض الأسعار بعملة","شراء","بيع"]$j$::jsonb),
 ('en', $j$["Exchange rates today","Official rate of the Central Bank of Egypt","* Calculated from the official dollar rate and the world rate","World market rate, not the Central Bank rate","Show prices in","Buy","Sell"]$j$::jsonb),
 ('ru', $j$["Курсы валют сегодня","Официальный курс Центрального банка Египта","* Рассчитано по официальному курсу доллара и мировому курсу","Мировой рыночный курс, не курс Центрального банка","Показывать цены в","Покупка","Продажа"]$j$::jsonb),
 ('uk', $j$["Курси валют сьогодні","Офіційний курс Центрального банку Єгипту","* Розраховано за офіційним курсом долара та світовим курсом","Світовий ринковий курс, не курс Центрального банку","Показувати ціни в","Купівля","Продаж"]$j$::jsonb),
 ('it', $j$["Cambi di oggi","Cambio ufficiale della Banca Centrale d’Egitto","* Calcolato dal cambio ufficiale del dollaro e dal cambio mondiale","Cambio di mercato mondiale, non della Banca Centrale","Mostra i prezzi in","Acquisto","Vendita"]$j$::jsonb),
 ('de', $j$["Wechselkurse heute","Offizieller Kurs der Ägyptischen Zentralbank","* Berechnet aus dem offiziellen Dollarkurs und dem Weltmarktkurs","Weltmarktkurs, nicht der Kurs der Zentralbank","Preise anzeigen in","Ankauf","Verkauf"]$j$::jsonb),
 ('pl', $j$["Kursy walut dzisiaj","Oficjalny kurs Centralnego Banku Egiptu","* Obliczone z oficjalnego kursu dolara i kursu światowego","Światowy kurs rynkowy, nie kurs Banku Centralnego","Pokaż ceny w","Kupno","Sprzedaż"]$j$::jsonb),
 ('zh', $j$["今日汇率","埃及中央银行官方汇率","* 按官方美元汇率和国际汇率折算","国际市场汇率，非中央银行汇率","价格显示币种","买入","卖出"]$j$::jsonb),
 ('ja', $j$["本日の為替レート","エジプト中央銀行の公式レート","* 公式ドルレートと国際レートから算出","国際市場レート（中央銀行のレートではありません）","価格の表示通貨","買値","売値"]$j$::jsonb)
) as l(lang, vals)
on conflict (key, language_code) do update set value = excluded.value;
