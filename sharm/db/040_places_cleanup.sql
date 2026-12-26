-- 040: تنضيف أماكن الخريطة. نقط كتير جاية من OpenStreetMap مالهاش معنى للسائح (حمام سباحة رقم 3 جوه فندق، «Reception»، «Wi-Fi»...)
-- أو متكررة لنفس المكان. بتتخبّى (is_active = false) ومابتتمسحش، والسبب متسجل في extra.hidden عشان ترجع بسهولة:
--   update sharm.places set is_active = true, extra = extra - 'hidden' where extra ->> 'hidden' = 'generic';
-- مابيتلمسش أي مكان ليه صاحب مسجل، أو ليه وصف أو صور أو تليفون أو موقع أو مواعيد أو سعر.
with p as (
  select id, category_code c, lower(btrim(coalesce(name ->> 'en', name ->> 'default'))) ln, lat, lng, provider_id,
         (description is not null and description <> '{}'::jsonb)::int + coalesce(media ? 'photos', false)::int + (phone is not null)::int + (website is not null)::int
         + (hours is not null)::int + (price_from is not null)::int as richness
    from sharm.places where is_active),
generic as (select id, 'generic' as why from p where provider_id is null and richness = 0 and (
        ln in ('beach','main beach','beach bar','pool bar','main pool bar','lobby bar','main bar','family pool bar','kids pool bar','sports bar','sky bar','main restaurant','kids club','mini club','kids klub',
               'reception','meeting rooms','shops','wi-fi','36','9b','uc','clinic cabinet','adults only','bassein','body building','kids'' pool','tank','public 2$ per day','aqua park','aquapark','aqua park kids',
               'health club','fitness, sauna','sauna & spa','spa & gym','tennis court','kids play ground','foot ball playground','billiards and table tennis','diving center','diving centre',
               'fish restaurant','fish restaraunt','italian restaurant','indian restaurant','indian res','china res','supermarket','super market','souvenir shop','excursions','spa + massage','vip spa',
               'ladies spa','casual wear. shoes','game zone','sharm','main gate')
        or ln ~ '^(pool|kids pool|pool bar)\s*\d+(\s*vip)?$' or (c = 'fun' and ln ~ 'pool$'))),
dup as (select b.id, 'duplicate' as why from p a join p b on a.ln = b.ln and a.id <> b.id and b.provider_id is null
         and 6371000 * 2 * asin(sqrt(power(sin(radians(b.lat - a.lat) / 2), 2) + cos(radians(a.lat)) * cos(radians(b.lat)) * power(sin(radians(b.lng - a.lng) / 2), 2))) < 250
         and (a.richness > b.richness or (a.richness = b.richness and a.id < b.id))),
allr as (select id, min(why) as why from (select * from generic union all select * from dup) s group by id)
update sharm.places pl set is_active = false, extra = coalesce(pl.extra, '{}'::jsonb) || jsonb_build_object('hidden', allr.why) from allr where allr.id = pl.id;

-- اسم فندق كان مكتوب جواه رقم تليفون
update sharm.places set name = (select jsonb_object_agg(k, btrim(regexp_replace(v, '\s*0\d{10}\s*', ' ', 'g'))) from jsonb_each_text(name) as e(k, v))
 where name ->> 'en' ~ '0\d{10}';
