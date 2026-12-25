begin;
-- واجهة القراءة العامة للتطبيق الجديد: دالتين في public بيرجّعوا اللي الواجهة محتاجاه بس.
-- الجداول نفسها في sharm فاضلة مقفولة.

update sharm.services set icon = v.icon from (values
  ('ride','car'), ('shop_trip','cart'), ('food','food'), ('mart','bag'), ('pharmacy','pill'), ('trips','ship')
) as v(code, icon) where services.code = v.code;
update sharm.cities set lat = 27.915, lng = 34.33 where slug = 'sharm-el-sheikh';

insert into sharm.translations (key, language_code, value)
select e.key, l.lang, e.value
from jsonb_each($ui${
 "ar":{"here":"موقعك دلوقتي","h1":"عايز إيه في شرم؟","search":"دوّر على مكان، مطعم أو خدمة","soon":"قريبًا","soft":"افتتاح تجريبي","tagline":"فكرة ابتدت في القاهرة، واخترنا شرم الشيخ للانطلاق","nav_home":"الرئيسية","nav_map":"الخريطة","nav_orders":"طلباتي","nav_account":"حسابي","promo_title":"توصيلة من مكانك أو لمكانك","promo_sub":"اعرض سعرك والسواق يوافق أو يفاصل","promo_go":"اطلب","tile_places":"أماكن المدينة","tile_guide":"دليل السائح","air":"الجو","sea":"البحر","all":"الكل","call":"اتصل","website":"الموقع","ride":"توصيلة لهنا","review":"اكتب تقييم","upload":"ارفع صورة أو فيديو","places":"مكان","me":"موقعي","map_search":"دوّر على مكان","brand":"مضمونة","open_map":"افتح خريطة المدينة"},
 "en":{"here":"Your location","h1":"What do you need in Sharm?","search":"Search places, food or services","soon":"Soon","soft":"Soft opening","tagline":"An idea born in Cairo. We chose Sharm El Sheikh to launch.","nav_home":"Home","nav_map":"Map","nav_orders":"Orders","nav_account":"Account","promo_title":"A ride from or to where you are","promo_sub":"Name your price. The driver accepts or counters.","promo_go":"Request","tile_places":"City places","tile_guide":"Tourist guide","air":"Air","sea":"Sea","all":"All","call":"Call","website":"Website","ride":"Ride here","review":"Write a review","upload":"Add a photo or video","places":"places","me":"My location","map_search":"Search places","brand":"Madmona","open_map":"Open the city map"},
 "ru":{"here":"Вы здесь","h1":"Что вам нужно в Шарме?","search":"Места, еда или услуги","soon":"Скоро","soft":"Пробное открытие","tagline":"Идея родилась в Каире. Для запуска мы выбрали Шарм-эль-Шейх.","nav_home":"Главная","nav_map":"Карта","nav_orders":"Заказы","nav_account":"Профиль","promo_title":"Поездка от вас или к вам","promo_sub":"Назовите цену. Водитель согласится или предложит свою.","promo_go":"Заказать","tile_places":"Места города","tile_guide":"Гид туриста","air":"Воздух","sea":"Море","all":"Все","call":"Позвонить","website":"Сайт","ride":"Поехать сюда","review":"Оставить отзыв","upload":"Добавить фото или видео","places":"мест","me":"Где я","map_search":"Поиск мест","brand":"Madmona","open_map":"Открыть карту города"},
 "uk":{"here":"Ви тут","h1":"Що вам потрібно в Шармі?","search":"Місця, їжа або послуги","soon":"Скоро","soft":"Пробне відкриття","tagline":"Ідея народилася в Каїрі. Для запуску ми обрали Шарм-ель-Шейх.","nav_home":"Головна","nav_map":"Карта","nav_orders":"Замовлення","nav_account":"Профіль","promo_title":"Поїздка від вас або до вас","promo_sub":"Назвіть ціну. Водій погодиться або запропонує свою.","promo_go":"Замовити","tile_places":"Місця міста","tile_guide":"Гід туриста","air":"Повітря","sea":"Море","all":"Усі","call":"Зателефонувати","website":"Сайт","ride":"Поїхати сюди","review":"Залишити відгук","upload":"Додати фото або відео","places":"місць","me":"Де я","map_search":"Пошук місць","brand":"Madmona","open_map":"Відкрити карту міста"},
 "it":{"here":"La tua posizione","h1":"Di cosa hai bisogno a Sharm?","search":"Cerca luoghi, cibo o servizi","soon":"Presto","soft":"Apertura di prova","tagline":"Un’idea nata al Cairo. Abbiamo scelto Sharm el-Sheikh per partire.","nav_home":"Home","nav_map":"Mappa","nav_orders":"Ordini","nav_account":"Account","promo_title":"Una corsa da o verso dove sei","promo_sub":"Proponi il tuo prezzo. L’autista accetta o rilancia.","promo_go":"Richiedi","tile_places":"Luoghi della città","tile_guide":"Guida turistica","air":"Aria","sea":"Mare","all":"Tutti","call":"Chiama","website":"Sito","ride":"Portami qui","review":"Scrivi una recensione","upload":"Aggiungi foto o video","places":"luoghi","me":"La mia posizione","map_search":"Cerca un luogo","brand":"Madmona","open_map":"Apri la mappa della città"},
 "de":{"here":"Ihr Standort","h1":"Was brauchen Sie in Scharm?","search":"Orte, Essen oder Services suchen","soon":"Bald","soft":"Soft Opening","tagline":"Eine Idee aus Kairo. Für den Start haben wir Scharm El-Scheich gewählt.","nav_home":"Start","nav_map":"Karte","nav_orders":"Bestellungen","nav_account":"Konto","promo_title":"Eine Fahrt von oder zu Ihrem Standort","promo_sub":"Nennen Sie Ihren Preis. Der Fahrer nimmt an oder macht ein Gegenangebot.","promo_go":"Anfragen","tile_places":"Orte der Stadt","tile_guide":"Reiseführer","air":"Luft","sea":"Meer","all":"Alle","call":"Anrufen","website":"Website","ride":"Hierhin fahren","review":"Bewertung schreiben","upload":"Foto oder Video hinzufügen","places":"Orte","me":"Mein Standort","map_search":"Orte suchen","brand":"Madmona","open_map":"Stadtkarte öffnen"},
 "pl":{"here":"Twoja lokalizacja","h1":"Czego potrzebujesz w Szarm?","search":"Szukaj miejsc, jedzenia lub usług","soon":"Wkrótce","soft":"Otwarcie próbne","tagline":"Pomysł narodził się w Kairze. Na start wybraliśmy Szarm el-Szejk.","nav_home":"Start","nav_map":"Mapa","nav_orders":"Zamówienia","nav_account":"Konto","promo_title":"Przejazd od Ciebie lub do Ciebie","promo_sub":"Podaj swoją cenę. Kierowca zaakceptuje lub zaproponuje inną.","promo_go":"Zamów","tile_places":"Miejsca w mieście","tile_guide":"Przewodnik","air":"Powietrze","sea":"Morze","all":"Wszystkie","call":"Zadzwoń","website":"Strona","ride":"Jedź tutaj","review":"Napisz opinię","upload":"Dodaj zdjęcie lub wideo","places":"miejsc","me":"Moja lokalizacja","map_search":"Szukaj miejsc","brand":"Madmona","open_map":"Otwórz mapę miasta"},
 "zh":{"here":"您的位置","h1":"您在沙姆需要什么？","search":"搜索地点、美食或服务","soon":"即将推出","soft":"试运营","tagline":"诞生于开罗的想法，我们选择从沙姆沙伊赫起步。","nav_home":"首页","nav_map":"地图","nav_orders":"订单","nav_account":"账户","promo_title":"从您所在位置出发或前往的行程","promo_sub":"报出您的价格，司机接受或还价。","promo_go":"叫车","tile_places":"城市地点","tile_guide":"旅游指南","air":"气温","sea":"海水","all":"全部","call":"拨打电话","website":"网站","ride":"去这里","review":"写评价","upload":"添加照片或视频","places":"个地点","me":"我的位置","map_search":"搜索地点","brand":"Madmona","open_map":"打开城市地图"},
 "ja":{"here":"現在地","h1":"シャルムで何をお探しですか？","search":"場所・グルメ・サービスを検索","soon":"近日公開","soft":"プレオープン","tagline":"カイロで生まれたアイデア。スタートの地にシャルム・エル・シェイクを選びました。","nav_home":"ホーム","nav_map":"マップ","nav_orders":"注文","nav_account":"アカウント","promo_title":"現在地から、または現在地までの送迎","promo_sub":"希望料金を提示。ドライバーが承諾または再提示します。","promo_go":"依頼する","tile_places":"街のスポット","tile_guide":"観光ガイド","air":"気温","sea":"海水温","all":"すべて","call":"電話する","website":"ウェブサイト","ride":"ここへ行く","review":"レビューを書く","upload":"写真・動画を追加","places":"件","me":"現在地","map_search":"場所を検索","brand":"Madmona","open_map":"街のマップを開く"}
}$ui$::jsonb) as l(lang, strings)
cross join lateral jsonb_each_text(l.strings) as e(key, value)
on conflict (key, language_code) do update set value = excluded.value;

create or replace function public.sharm_bootstrap() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'languages', (select jsonb_agg(jsonb_build_object('code', code, 'name', name, 'dir', dir) order by sort) from languages where is_active),
    'services', (select jsonb_agg(jsonb_build_object('code', code, 'name', name, 'icon', icon, 'payment', payment) order by sort) from services where is_active),
    'categories', (select jsonb_agg(jsonb_build_object('code', code, 'name', name) order by sort) from place_categories),
    'city', (select jsonb_build_object('slug', slug, 'name', name, 'lat', lat, 'lng', lng) from cities where is_active order by slug limit 1),
    'soft_opening', coalesce((select value from settings where key = 'soft_opening'), 'false'::jsonb),
    'strings', (select jsonb_object_agg(language_code, s) from (select language_code, jsonb_object_agg(key, value) as s from translations group by language_code) t),
    'place_count', (select count(*) from places where is_active)
  );
$$;

create or replace function public.sharm_places() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'id', p.id, 'c', p.category_code, 'n', p.name,
    'd', case when p.description_reviewed then p.description end,
    'lat', p.lat, 'lng', p.lng, 'ph', p.phone, 'w', p.website,
    'h', coalesce(p.hours ->> 'osm', p.hours ->> 'text'),
    'm', p.media, 'r', p.rating_avg, 'rc', nullif(p.rating_count, 0)
  ))), '[]'::jsonb)
  from places p where p.is_active;
$$;

grant execute on function public.sharm_bootstrap() to anon, authenticated;
grant execute on function public.sharm_places() to anon, authenticated;

commit;
