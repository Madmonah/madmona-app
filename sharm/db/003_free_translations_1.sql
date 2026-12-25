-- ترجمة مجانية بالكامل، خطوة 1 و2:
-- (1) أسماء الأماكن المكتوبة بحروف لاتينية تتنسخ زي ما هي للغات اللاتينية (اسم علم مش بيترجم).
-- (2) عناوين الواجهة (أقسام الأماكن، الخدمات، مستندات السواق، اسم المدينة) مترجمة يدوي في الشات.

select count(*) as copied_names from (
  select sharm.apply_translation(q.id, q.source_text, 'copy')
  from sharm.translation_queue q
  where q.table_name = 'places' and q.column_name = 'name' and q.status = 'pending'
    and q.target_lang in ('en','it','de','pl')
    and q.source_text ~ '^[\x20-\x7E\u00A0-\u024F]+$'
) s;

select count(*) as label_translations from (
  select sharm.apply_translation(q.id, e.t, 'claude-chat')
  from jsonb_to_recordset($tr$[
   {"tbl":"place_categories","k":"sight","tr":{"ru":"Достопримечательности","uk":"Визначні місця","it":"Attrazioni","de":"Sehenswürdigkeiten","pl":"Atrakcje","zh":"景点","ja":"観光スポット"}},
   {"tbl":"place_categories","k":"hotel","tr":{"ru":"Отели и курорты","uk":"Готелі та курорти","it":"Hotel e resort","de":"Hotels & Resorts","pl":"Hotele i kurorty","zh":"酒店与度假村","ja":"ホテル・リゾート"}},
   {"tbl":"place_categories","k":"restaurant","tr":{"ru":"Рестораны","uk":"Ресторани","it":"Ristoranti","de":"Restaurants","pl":"Restauracje","zh":"餐厅","ja":"レストラン"}},
   {"tbl":"place_categories","k":"cafe","tr":{"ru":"Кафе и бары","uk":"Кафе та бари","it":"Caffè e bar","de":"Cafés & Bars","pl":"Kawiarnie i bary","zh":"咖啡馆与酒吧","ja":"カフェ・バー"}},
   {"tbl":"place_categories","k":"supermarket","tr":{"ru":"Супермаркеты","uk":"Супермаркети","it":"Supermercati","de":"Supermärkte","pl":"Supermarkety","zh":"超市","ja":"スーパーマーケット"}},
   {"tbl":"place_categories","k":"shop","tr":{"ru":"Магазины","uk":"Магазини","it":"Negozi","de":"Geschäfte","pl":"Sklepy","zh":"商店","ja":"ショップ"}},
   {"tbl":"place_categories","k":"pharmacy","tr":{"ru":"Аптеки","uk":"Аптеки","it":"Farmacie","de":"Apotheken","pl":"Apteki","zh":"药店","ja":"薬局"}},
   {"tbl":"place_categories","k":"fun","tr":{"ru":"Развлечения","uk":"Розваги","it":"Divertimento","de":"Freizeit & Unterhaltung","pl":"Rozrywka","zh":"休闲娱乐","ja":"レジャー"}},
   {"tbl":"place_categories","k":"beach","tr":{"ru":"Пляжи","uk":"Пляжі","it":"Spiagge","de":"Strände","pl":"Plaże","zh":"海滩","ja":"ビーチ"}},
   {"tbl":"place_categories","k":"diving","tr":{"ru":"Дайвинг","uk":"Дайвінг","it":"Immersioni","de":"Tauchen","pl":"Nurkowanie","zh":"潜水","ja":"ダイビング"}},
   {"tbl":"place_categories","k":"exchange","tr":{"ru":"Банки и обмен валют","uk":"Банки та обмін валют","it":"Banche e cambio","de":"Banken & Geldwechsel","pl":"Banki i kantory","zh":"银行与货币兑换","ja":"銀行・両替"}},
   {"tbl":"place_categories","k":"telecom","tr":{"ru":"Мобильные операторы","uk":"Мобільні оператори","it":"Operatori mobili","de":"Mobilfunkanbieter","pl":"Operatorzy komórkowi","zh":"移动运营商","ja":"携帯キャリア"}},
   {"tbl":"place_categories","k":"hospital","tr":{"ru":"Больницы и клиники","uk":"Лікарні та клініки","it":"Ospedali e cliniche","de":"Krankenhäuser & Kliniken","pl":"Szpitale i kliniki","zh":"医院与诊所","ja":"病院・クリニック"}},
   {"tbl":"place_categories","k":"police","tr":{"ru":"Полиция","uk":"Поліція","it":"Polizia","de":"Polizei","pl":"Policja","zh":"警察","ja":"警察"}},
   {"tbl":"place_categories","k":"fuel","tr":{"ru":"Заправки","uk":"Заправки","it":"Distributori di benzina","de":"Tankstellen","pl":"Stacje paliw","zh":"加油站","ja":"ガソリンスタンド"}},
   {"tbl":"place_categories","k":"transport","tr":{"ru":"Аэропорт и транспорт","uk":"Аеропорт і транспорт","it":"Aeroporto e trasporti","de":"Flughafen & Verkehr","pl":"Lotnisko i transport","zh":"机场与交通","ja":"空港・交通"}},
   {"tbl":"place_categories","k":"other","tr":{"ru":"Другие места","uk":"Інші місця","it":"Altri luoghi","de":"Weitere Orte","pl":"Inne miejsca","zh":"其他地点","ja":"その他"}},
   {"tbl":"services","k":"ride","tr":{"ru":"Поездка","uk":"Поїздка","it":"Corsa","de":"Fahrt","pl":"Przejazd","zh":"打车","ja":"配車"}},
   {"tbl":"services","k":"shop_trip","tr":{"ru":"Поездка в магазин","uk":"Поїздка до магазину","it":"Corsa al negozio","de":"Fahrt zum Geschäft","pl":"Przejazd do sklepu","zh":"购物接送","ja":"買い物送迎"}},
   {"tbl":"services","k":"food","tr":{"ru":"Рестораны","uk":"Ресторани","it":"Ristoranti","de":"Restaurants","pl":"Restauracje","zh":"餐厅","ja":"レストラン"}},
   {"tbl":"services","k":"mart","tr":{"ru":"Маркет","uk":"Маркет","it":"Market","de":"Markt","pl":"Market","zh":"超市","ja":"マート"}},
   {"tbl":"services","k":"pharmacy","tr":{"ru":"Аптека","uk":"Аптека","it":"Farmacia","de":"Apotheke","pl":"Apteka","zh":"药店","ja":"薬局"}},
   {"tbl":"services","k":"trips","tr":{"ru":"Туры и вечера","uk":"Тури та вечори","it":"Escursioni e serate","de":"Ausflüge & Abende","pl":"Wycieczki i wieczory","zh":"游览与夜生活","ja":"ツアー・ナイト"}}
  ]$tr$::jsonb) as x(tbl text, k text, tr jsonb)
  cross join lateral jsonb_each_text(x.tr) as e(lang, t)
  join sharm.translation_queue q on q.table_name = x.tbl and q.row_key = x.k and q.column_name = 'name' and q.target_lang = e.lang
) s;

select count(*) as document_translations from (
  select sharm.apply_translation(q.id, e.t, 'claude-chat')
  from jsonb_to_recordset($tr$[
   {"k":"basic_info","tr":{"en":"Basic information","ru":"Основные данные","uk":"Основні дані","it":"Dati di base","de":"Grunddaten","pl":"Dane podstawowe","zh":"基本信息","ja":"基本情報"}},
   {"k":"driving_license","tr":{"en":"Driving licence","ru":"Водительское удостоверение","uk":"Посвідчення водія","it":"Patente di guida","de":"Führerschein","pl":"Prawo jazdy","zh":"驾驶证","ja":"運転免許証"}},
   {"k":"national_id","tr":{"en":"National ID card","ru":"Удостоверение личности","uk":"Посвідчення особи","it":"Carta d'identità","de":"Personalausweis","pl":"Dowód osobisty","zh":"身份证","ja":"身分証明書"}},
   {"k":"vehicle_info","tr":{"en":"Vehicle details","ru":"Данные автомобиля","uk":"Дані автомобіля","it":"Dati del veicolo","de":"Fahrzeugdaten","pl":"Dane pojazdu","zh":"车辆信息","ja":"車両情報"}},
   {"k":"car_license","tr":{"en":"Vehicle licence","ru":"Свидетельство о регистрации автомобиля","uk":"Свідоцтво про реєстрацію автомобіля","it":"Libretto di circolazione","de":"Fahrzeugschein","pl":"Dowód rejestracyjny","zh":"行驶证","ja":"車検証"}},
   {"k":"criminal_record","tr":{"en":"Criminal record certificate","ru":"Справка об отсутствии судимости","uk":"Довідка про несудимість","it":"Certificato del casellario giudiziale","de":"Führungszeugnis","pl":"Zaświadczenie o niekaralności","zh":"无犯罪记录证明","ja":"無犯罪証明書"}}
  ]$tr$::jsonb) as x(k text, tr jsonb)
  cross join lateral jsonb_each_text(x.tr) as e(lang, t)
  join sharm.document_requirements d on d.code = x.k
  join sharm.translation_queue q on q.table_name = 'document_requirements' and q.row_key = d.id::text and q.column_name = 'name' and q.target_lang = e.lang
) s;

select count(*) as city_translations from (
  select sharm.apply_translation(q.id, e.t, 'claude-chat')
  from jsonb_each_text('{"uk":"Шарм-ель-Шейх","it":"Sharm el-Sheikh","pl":"Szarm el-Szejk","zh":"沙姆沙伊赫","ja":"シャルム・エル・シェイク"}'::jsonb) as e(lang, t)
  join sharm.cities c on c.slug = 'sharm-el-sheikh'
  join sharm.translation_queue q on q.table_name = 'cities' and q.row_key = c.id::text and q.column_name = 'name' and q.target_lang = e.lang
) s;
