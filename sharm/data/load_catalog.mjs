// تحميل كتالوج السوبرماركت والصيدلية في القاعدة: sharm.categories + sharm.master_products
// الصيغة: الماركة عربي|الماركة إنجليزي|الصنف عربي|الصنف إنجليزي|الأحجام (بفاصلة)
// التشغيل: node sharm/data/load_catalog.mjs  → يطلّع _catalog.sql (آمن يتشغّل أكتر من مرة)
import { writeFileSync } from 'node:fs'

const MART = {
'مياه|Water': `نستله بيور لايف|Nestle Pure Life|مياه معدنية|Mineral water|330 مل,600 مل,1.5 لتر,كرتونة 12×600 مل
أكوافينا|Aquafina|مياه شرب|Drinking water|600 مل,1.5 لتر
داساني|Dasani|مياه شرب|Drinking water|600 مل,1.5 لتر
بركة|Baraka|مياه معدنية|Mineral water|600 مل,1.5 لتر
سيوة|Siwa|مياه معدنية طبيعية|Natural mineral water|600 مل,1.5 لتر
حياة|Hayat|مياه معدنية|Mineral water|600 مل,1.5 لتر
صافي|Safi|مياه معدنية|Mineral water|600 مل,1.5 لتر
إيفيان|Evian|مياه معدنية مستوردة|Imported mineral water|500 مل,1.5 لتر
بيريه|Perrier|مياه فوارة|Sparkling water|330 مل
سان بيليجرينو|San Pellegrino|مياه فوارة|Sparkling water|250 مل,750 مل`,
'مشروبات غازية|Soft drinks': `كوكاكولا|Coca-Cola|كولا|Cola|كانز 330 مل,1 لتر,2.25 لتر
كوكاكولا|Coca-Cola|كولا زيرو|Cola Zero|كانز 330 مل,1 لتر
بيبسي|Pepsi|كولا|Cola|كانز 330 مل,1 لتر,2.25 لتر
بيبسي|Pepsi|دايت|Diet|كانز 330 مل
سبرايت|Sprite|ليمون|Lemon-lime|كانز 330 مل,1 لتر
سفن أب|7UP|ليمون|Lemon-lime|كانز 330 مل,1 لتر
فانتا|Fanta|برتقال|Orange|كانز 330 مل,1 لتر
ميرندا|Mirinda|برتقال|Orange|كانز 330 مل,1 لتر
شويبس|Schweppes|رمان|Pomegranate|كانز 330 مل
شويبس|Schweppes|تونيك|Tonic water|كانز 330 مل
شويبس|Schweppes|صودا|Soda water|كانز 330 مل
في كولا|V Cola|كولا|Cola|كانز 330 مل,1 لتر
فيروز|Fayrouz|شعير بالأناناس|Pineapple malt drink|كانز 330 مل
فيروز|Fayrouz|شعير بالتفاح|Apple malt drink|كانز 330 مل
بيريل|Birell|شعير بدون كحول|Non-alcoholic malt|زجاجة 330 مل`,
'عصائر ومشروبات طاقة|Juices & energy drinks': `جهينة|Juhayna|بيور برتقال|Pure orange juice|235 مل,1 لتر
جهينة|Juhayna|بيور مانجو|Pure mango juice|235 مل,1 لتر
جهينة|Juhayna|بيور تفاح|Pure apple juice|235 مل,1 لتر
جهينة|Juhayna|بيور جوافة|Pure guava juice|235 مل,1 لتر
بيتي|Beyti|تروبيكانا برتقال|Tropicana orange|1 لتر
بيتي|Beyti|تروبيكانا مانجو|Tropicana mango|1 لتر
لمار|Lamar|عصير برتقال 100%|100% orange juice|1 لتر
لمار|Lamar|عصير تفاح 100%|100% apple juice|1 لتر
بست|Best|مانجو|Mango nectar|كانز 330 مل
ريد بل|Red Bull|مشروب طاقة|Energy drink|250 مل
ريد بل|Red Bull|مشروب طاقة بدون سكر|Sugar-free energy drink|250 مل
باور هورس|Power Horse|مشروب طاقة|Energy drink|250 مل
ستينج|Sting|مشروب طاقة|Energy drink|275 مل
مونستر|Monster|مشروب طاقة|Energy drink|500 مل
ليبتون|Lipton|آيس تي خوخ|Ice tea peach|كانز 320 مل
ليبتون|Lipton|آيس تي ليمون|Ice tea lemon|كانز 320 مل
جاتوريد|Gatorade|مشروب رياضي|Sports drink|500 مل`,
'شاي وقهوة وسكر|Tea, coffee & sugar': `ليبتون|Lipton|شاي فتلة العلامة الصفراء|Yellow Label tea bags|25 كيس,100 كيس
ليبتون|Lipton|شاي ناعم|Loose tea|250 جم
ليبتون|Lipton|شاي أخضر|Green tea bags|25 كيس
العروسة|El Arosa|شاي ناعم|Loose tea|100 جم,250 جم
العروسة|El Arosa|شاي فتلة|Tea bags|25 كيس,100 كيس
أحمد تي|Ahmad Tea|شاي إيرل جراي|Earl Grey tea bags|25 كيس
إيزيس|Isis|نعناع|Peppermint tea bags|20 كيس
إيزيس|Isis|كركديه|Hibiscus tea bags|20 كيس
إيزيس|Isis|ينسون|Anise tea bags|20 كيس
نسكافيه|Nescafe|كلاسيك|Classic instant coffee|50 جم,100 جم,200 جم
نسكافيه|Nescafe|جولد|Gold instant coffee|100 جم
نسكافيه|Nescafe|3 في 1|3-in-1 sachets|علبة 12 كيس
نسكافيه|Nescafe|2 في 1|2-in-1 sachets|علبة 12 كيس
بونجورنو|Bonjorno|كابتشينو|Cappuccino sachets|علبة 12 كيس
أبو عوف|Abu Auf|بن تركي فاتح|Turkish coffee light roast|100 جم,250 جم
أبو عوف|Abu Auf|بن تركي محوج|Turkish coffee with cardamom|100 جم,250 جم
شاهين|Shaheen|بن تركي|Turkish coffee|100 جم,250 جم
كوفي ميت|Coffee-Mate|مبيض قهوة|Coffee creamer|400 جم
كادبوري|Cadbury|كاكاو بودرة|Cocoa powder|125 جم
الضحى|El Doha|سكر أبيض|White sugar|1 كجم
كاندريل|Canderel|سكر دايت|Sweetener tablets|100 قرص`,
'ألبان وبيض|Dairy & eggs': `جهينة|Juhayna|لبن كامل الدسم|Full-cream milk|200 مل,500 مل,1 لتر
جهينة|Juhayna|لبن نصف دسم|Half-cream milk|1 لتر
جهينة|Juhayna|لبن خالي الدسم|Skimmed milk|1 لتر
جهينة|Juhayna|مكس شوكولاتة|Mix chocolate milk|200 مل
جهينة|Juhayna|زبادي طبيعي|Plain yoghurt|105 جم
جهينة|Juhayna|زبادو فراولة|Zabado strawberry drink|220 مل
جهينة|Juhayna|رايب|Rayeb|440 مل
بيتي|Beyti|لبن كامل الدسم|Full-cream milk|1 لتر
لمار|Lamar|لبن كامل الدسم|Full-cream milk|1 لتر
لمار|Lamar|لبن خالي اللاكتوز|Lactose-free milk|1 لتر
المراعي|Almarai|لبن كامل الدسم|Full-cream milk|1 لتر
المراعي|Almarai|زبادي طبيعي|Plain yoghurt|105 جم
دانون|Danone|زبادي طبيعي|Plain yoghurt|105 جم
دانون|Danone|زبادي يوناني|Greek yoghurt|170 جم
أكتيفيا|Activia|زبادي|Yoghurt|120 جم
نيدو|Nido|لبن بودرة|Powdered milk|400 جم
دومتي|Domty|جبنة فيتا|Feta cheese|250 جم,500 جم
عبور لاند|Obour Land|جبنة فيتا|Feta cheese|250 جم,500 جم
بريزيدون|President|جبنة مثلثات|Cheese triangles|8 قطع,16 قطعة
بريزيدون|President|شيدر شرائح|Cheddar slices|200 جم
لافاش كيري|La Vache Qui Rit|جبنة مثلثات|Cheese triangles|8 قطع,16 قطعة
كيري|Kiri|جبنة كريمي مربعات|Cream cheese squares|6 قطع,12 قطعة
باندا|Panda|جبنة شيدر|Cheddar cheese|250 جم
تيما|Teama|جبنة مثلثات|Cheese triangles|8 قطع
فيلادلفيا|Philadelphia|جبنة كريمي|Cream cheese|180 جم
كاتيلو|Katilo|جبنة رومي|Roumy cheese|250 جم
كاتيلو|Katilo|موتزاريلا مبشورة|Shredded mozzarella|200 جم
لورباك|Lurpak|زبدة|Butter|200 جم
بريزيدون|President|زبدة|Butter|200 جم
جنة|Ganna|سمنة|Ghee|700 جم
بوك|Puck|قشطة|Cream|170 جم
بوك|Puck|كريمة طبخ|Cooking cream|500 مل
||بيض أبيض|White eggs|6 بيضات,كرتونة 30
||بيض أحمر|Brown eggs|6 بيضات,كرتونة 30`,
'مخبوزات|Bakery': `||عيش بلدي|Baladi bread|5 أرغفة
||عيش شامي|Shami bread|كيس
||عيش فينو|Fino rolls|5 قطع
ريتش بيك|Rich Bake|توست أبيض|White toast|كيس
ريتش بيك|Rich Bake|توست بني|Brown toast|كيس
ريتش بيك|Rich Bake|عيش برجر|Burger buns|6 قطع
ريتش بيك|Rich Bake|تورتيلا|Tortilla wraps|كيس
مولتو|Molto|كرواسون شوكولاتة|Chocolate croissant|قطعة
مولتو|Molto|كرواسون جبنة|Cheese croissant|قطعة
مولتو|Molto|ماجنوم كرواسون|Magnum croissant|قطعة
تودو|Todo|كيك براونيز|Brownies cake|قطعة
هوهوز|HoHos|كيك رول|Cake roll|قطعة
توينكيز|Twinkies|كيك بالكريمة|Cream cake|قطعة
بيك رولز|Bake Rolz|مقرمشات خبز|Bread chips|كيس
شمعدان|Shamedan|بقسماط|Rusks|250 جم`,
'فطار ومعلبات|Breakfast & canned food': `كيلوجز|Kellogg's|كورن فليكس|Corn Flakes|375 جم
نستله|Nestle|فيتنس|Fitness cereal|375 جم
نستله|Nestle|شوكابيك|Chocapic cereal|375 جم
تيميز|Temmy's|كورن فليكس|Corn flakes|250 جم
كويكر|Quaker|شوفان|Oats|500 جم
امتنان|Imtenan|عسل نحل برسيم|Clover honey|450 جم
فيتراك|Vitrac|مربى فراولة|Strawberry jam|430 جم
فيتراك|Vitrac|مربى تين|Fig jam|430 جم
هيرو|Hero|مربى مشمش|Apricot jam|350 جم
الرشيدي الميزان|El Rashidi El Mizan|حلاوة طحينية سادة|Plain halawa|315 جم,560 جم
الرشيدي الميزان|El Rashidi El Mizan|طحينة|Tahini|300 جم,500 جم
البوادي|El Bawadi|حلاوة طحينية|Halawa|500 جم
نوتيلا|Nutella|شوكولاتة دهن بالبندق|Hazelnut spread|350 جم,750 جم
||عسل أسود|Molasses|700 جم
أمريكانا|Americana|فول مدمس معلب|Canned fava beans|400 جم
حدائق كاليفورنيا|California Garden|فول مدمس معلب|Canned fava beans|400 جم
صن شاين|Sunshine|تونة قطع|Tuna chunks|185 جم
صن شاين|Sunshine|تونة مفتتة|Tuna flakes|185 جم
دولفين|Dolphin|تونة قطع|Tuna chunks|185 جم
هارفست|Harvest|ذرة حلوة معلبة|Canned sweet corn|340 جم
هارفست|Harvest|مشروم شرائح|Sliced mushrooms|400 جم
هاينز|Heinz|صلصة طماطم|Tomato paste|360 جم
فرشلي|Freshly|زيتون أخضر|Green olives|650 جم
فرشلي|Freshly|زيتون أسود شرائح|Sliced black olives|650 جم
حلواني|Halwani|لانشون سادة|Plain luncheon|250 جم
فرج الله|Faragello|لانشون|Luncheon|250 جم`,
'بقالة وطبخ|Groceries & cooking': `الضحى|El Doha|أرز مصري|Egyptian rice|1 كجم,5 كجم
الضحى|El Doha|أرز بسمتي|Basmati rice|1 كجم
الضحى|El Doha|عدس أصفر|Yellow lentils|500 جم
الضحى|El Doha|دقيق|Flour|1 كجم
ريجينا|Regina|مكرونة اسباجتي|Spaghetti|400 جم
ريجينا|Regina|مكرونة قلم|Penne|400 جم
الملكة|El Maleka|مكرونة اسباجتي|Spaghetti|400 جم
الملكة|El Maleka|شعرية|Vermicelli|400 جم
إندومي|Indomie|نودلز خضار|Vegetable noodles|70 جم,عبوة 5
إندومي|Indomie|نودلز فراخ|Chicken noodles|70 جم,عبوة 5
كريستال|Crystal|زيت عباد الشمس|Sunflower oil|800 مل,1.6 لتر
كريستال|Crystal|زيت ذرة|Corn oil|800 مل,1.6 لتر
عافية|Afia|زيت ذرة|Corn oil|800 مل,1.6 لتر
وادي فود|Wadi Food|زيت زيتون بكر ممتاز|Extra virgin olive oil|250 مل,500 مل
هاينز|Heinz|خل أبيض|White vinegar|1 لتر
||ملح|Salt|700 جم
كوكس|Cook's|فلفل أسود|Black pepper|50 جم
كوكس|Cook's|كمون|Cumin|50 جم
كوكس|Cook's|بهارات فراخ|Chicken spices|50 جم
ماجي|Maggi|مرقة دجاج|Chicken stock cubes|8 مكعبات,24 مكعب
كنور|Knorr|مرقة دجاج|Chicken stock cubes|8 مكعبات
هاينز|Heinz|كاتشب|Ketchup|340 جم,513 جم
هاينز|Heinz|مايونيز|Mayonnaise|310 جم
هاينز|Heinz|مسطردة|Mustard|245 جم
تاباسكو|Tabasco|صوص حار|Hot sauce|60 مل
كيكومان|Kikkoman|صويا صوص|Soy sauce|150 مل`,
'خضار وفاكهة|Fruit & vegetables': `||طماطم|Tomatoes|1 كجم
||خيار|Cucumbers|1 كجم
||بطاطس|Potatoes|1 كجم
||بصل|Onions|1 كجم
||ثوم|Garlic|250 جم
||فلفل رومي ألوان|Bell peppers|500 جم
||جزر|Carrots|1 كجم
||خس كابوتشي|Iceberg lettuce|قطعة
||ليمون|Lemons|500 جم
||نعناع أخضر|Fresh mint|حزمة
||بقدونس|Parsley|حزمة
||جرجير|Rocket|حزمة
||موز|Bananas|1 كجم
||تفاح أحمر|Red apples|1 كجم
||برتقال|Oranges|1 كجم
||يوسفي|Mandarins|1 كجم
||عنب|Grapes|1 كجم
||مانجو|Mango|1 كجم
||بطيخ|Watermelon|قطعة
||فراولة|Strawberries|500 جم
||جوافة|Guava|1 كجم
||رمان|Pomegranate|1 كجم
||تمر|Dates|500 جم
||أفوكادو|Avocado|قطعة`,
'لحوم ومجمدات|Meat & frozen': `كوكي|Koki|فراخ بانيه|Breaded chicken fillet|400 جم
كوكي|Koki|ناجتس|Chicken nuggets|400 جم
كوكي|Koki|استربس|Chicken strips|400 جم
كوكي|Koki|صدور فراخ مجمدة|Frozen chicken breasts|1 كجم
أطياب|Atyab|برجر لحم|Beef burgers|8 قطع
أطياب|Atyab|كفتة|Kofta|400 جم
أطياب|Atyab|سجق شرقي|Oriental sausage|350 جم
حلواني|Halwani|برجر لحم|Beef burgers|8 قطع
حلواني|Halwani|هوت دوج|Hot dogs|340 جم
أمريكانا|Americana|برجر فراخ|Chicken burgers|8 قطع
فارم فريتس|Farm Frites|بطاطس مجمدة|Frozen french fries|1 كجم,2.5 كجم
جيفركس|Givrex|خضار مشكل مجمد|Frozen mixed vegetables|400 جم
جيفركس|Givrex|بسلة مجمدة|Frozen peas|400 جم
جيفركس|Givrex|ملوخية مجمدة|Frozen molokhia|400 جم
بسمة|Basma|بامية مجمدة|Frozen okra|400 جم
||سمك فيليه مجمد|Frozen fish fillet|1 كجم
||جمبري مجمد|Frozen shrimp|400 جم
||لحم مفروم طازج|Fresh minced beef|500 جم
نستله|Nestle|آيس كريم ميجا|Mega ice cream stick|قطعة
نستله|Nestle|آيس كريم دولسيكا|Dolceca ice cream tub|1 لتر
||ثلج مكعبات|Ice cubes|كيس`,
'سناكس وحلويات|Snacks & sweets': `شيبسي|Chipsy|ملح|Salt chips|كيس وسط,كيس عائلي
شيبسي|Chipsy|جبنة متبلة|Seasoned cheese chips|كيس وسط,كيس عائلي
شيبسي|Chipsy|شطة وليمون|Chili and lemon chips|كيس وسط,كيس عائلي
شيبسي|Chipsy|طماطم|Tomato chips|كيس وسط
دوريتوس|Doritos|جبنة ناتشو|Nacho cheese|كيس وسط,كيس عائلي
دوريتوس|Doritos|شطة حلوة|Sweet chili|كيس وسط
شيتوس|Cheetos|مقرمش بالجبنة|Crunchy cheese|كيس وسط
تايجر|Tiger|شطة وليمون|Chili and lemon chips|كيس وسط
برينجلز|Pringles|أوريجينال|Original|165 جم
برينجلز|Pringles|سور كريم وبصل|Sour cream and onion|165 جم
أبو عوف|Abu Auf|مكسرات مشكلة|Mixed nuts|150 جم
أبو عوف|Abu Auf|فول سوداني محمص|Roasted peanuts|150 جم
أبو عوف|Abu Auf|لب سوري|Seeds|150 جم
أوريو|Oreo|بسكويت أصلي|Original biscuits|عبوة صغيرة,عبوة كبيرة
بسكو مصر|Bisco Misr|بسكويت لوكس|Luxe biscuits|علبة
أولكر|Ulker|بسكويت بسكريم|Biskrem|علبة
لوتس|Lotus|بسكويت بيسكوف|Biscoff biscuits|250 جم
تاك|TUC|بسكويت مملح|Salted crackers|100 جم
كادبوري|Cadbury|ديري ميلك سادة|Dairy Milk|قطعة صغيرة,قطعة كبيرة
كادبوري|Cadbury|ديري ميلك بالبندق|Dairy Milk hazelnut|قطعة
جالاكسي|Galaxy|شوكولاتة باللبن|Milk chocolate|قطعة صغيرة,قطعة كبيرة
كيت كات|KitKat|4 أصابع|4 fingers|قطعة
سنيكرز|Snickers|شوكولاتة|Chocolate bar|قطعة
مارس|Mars|شوكولاتة|Chocolate bar|قطعة
تويكس|Twix|شوكولاتة|Chocolate bar|قطعة
باونتي|Bounty|شوكولاتة جوز هند|Coconut chocolate bar|قطعة
كيندر|Kinder|بوينو|Bueno|قطعة
كيندر|Kinder|شوكولاتة أصابع|Chocolate sticks|4 أصابع,8 أصابع
كورونا|Corona|شوكولاتة باللبن|Milk chocolate|قطعة
فيريرو روشيه|Ferrero Rocher|شوكولاتة|Chocolates|3 قطع,16 قطعة
كلوريتس|Clorets|لبان نعناع|Mint gum|عبوة
ترايدنت|Trident|لبان بدون سكر|Sugar-free gum|عبوة
منتوس|Mentos|نعناع|Mint roll|عبوة
هاريبو|Haribo|جيلي دببة|Gold bears gummies|80 جم`,
'أطفال|Baby': `بامبرز|Pampers|حفاضات مقاس 3|Diapers size 3|عبوة صغيرة,عبوة توفير
بامبرز|Pampers|حفاضات مقاس 4|Diapers size 4|عبوة صغيرة,عبوة توفير
بامبرز|Pampers|حفاضات مقاس 5|Diapers size 5|عبوة صغيرة,عبوة توفير
مولفيكس|Molfix|حفاضات مقاس 3|Diapers size 3|عبوة
مولفيكس|Molfix|حفاضات مقاس 4|Diapers size 4|عبوة
مولفيكس|Molfix|حفاضات مقاس 5|Diapers size 5|عبوة
بامبرز|Pampers|مناديل مبللة للأطفال|Baby wipes|64 منديل
جونسون|Johnson's|مناديل مبللة للأطفال|Baby wipes|72 منديل
جونسون|Johnson's|شامبو أطفال|Baby shampoo|200 مل,500 مل
جونسون|Johnson's|زيت أطفال|Baby oil|200 مل
جونسون|Johnson's|بودرة أطفال|Baby powder|200 جم
بيبيلاك|Bebelac|لبن أطفال 1|Infant formula 1|400 جم
بيبيلاك|Bebelac|لبن أطفال 2|Follow-on formula 2|400 جم
أبتاميل|Aptamil|لبن أطفال 1|Infant formula 1|400 جم
سيريلاك|Cerelac|قمح باللبن|Wheat with milk cereal|125 جم
هيرو بيبي|Hero Baby|أكل أطفال فواكه|Fruit baby food jar|125 جم
سودوكريم|Sudocrem|كريم حفاضات|Nappy cream|60 جم
فارلين|Farlin|ببرونة|Baby bottle|قطعة`,
'عناية شخصية|Personal care': `بانتين|Pantene|شامبو|Shampoo|200 مل,400 مل
بانتين|Pantene|بلسم|Conditioner|360 مل
هيد آند شولدرز|Head & Shoulders|شامبو ضد القشرة|Anti-dandruff shampoo|200 مل,400 مل
صانسيلك|Sunsilk|شامبو|Shampoo|350 مل
كلير|Clear|شامبو رجالي|Men shampoo|360 مل
دوف|Dove|شامبو|Shampoo|350 مل
دوف|Dove|صابون|Beauty bar|قطعة 125 جم
دوف|Dove|شاور جل|Body wash|250 مل
لوكس|Lux|صابون|Soap bar|قطعة 120 جم
لوكس|Lux|شاور جل|Shower gel|250 مل
ديتول|Dettol|صابون|Soap bar|قطعة 115 جم
ديتول|Dettol|صابون سائل لليدين|Hand wash|200 مل
ديتول|Dettol|معقم يدين|Hand sanitiser|50 مل
سيجنال|Signal|معجون أسنان|Toothpaste|50 مل,100 مل
كولجيت|Colgate|معجون أسنان|Toothpaste|100 مل
سنسوداين|Sensodyne|معجون أسنان للحساسية|Sensitive toothpaste|75 مل
كلوس أب|Closeup|معجون أسنان|Toothpaste|100 مل
أورال بي|Oral-B|فرشة أسنان|Toothbrush|قطعة
ليسترين|Listerine|غسول فم|Mouthwash|250 مل
ريكسونا|Rexona|مزيل عرق سبراي رجالي|Men deodorant spray|150 مل
ريكسونا|Rexona|مزيل عرق سبراي حريمي|Women deodorant spray|150 مل
نيفيا|Nivea|مزيل عرق رول|Roll-on deodorant|50 مل
أكس|Axe|سبراي للجسم|Body spray|150 مل
جيليت|Gillette|ماكينة حلاقة بلو 2|Blue II disposable razors|عبوة 5
جيليت|Gillette|رغوة حلاقة|Shaving foam|200 مل
أولويز|Always|فوط صحية ألترا|Ultra sanitary pads|عبوة 8,عبوة 16
أولويز|Always|فوط صحية ليلية|Night sanitary pads|عبوة 8
أو بي|o.b.|تامبون|Tampons|عبوة 16
فاين|Fine|مناديل ورقية|Facial tissues|علبة
فاين|Fine|مناديل جيب|Pocket tissues|10 باكيت
زينة|Zeina|مناديل ورقية|Facial tissues|علبة
نيفيا|Nivea|كريم مرطب|Creme|60 مل,150 مل
فازلين|Vaseline|جيلي|Petroleum jelly|100 مل
فازلين|Vaseline|لوشن للجسم|Body lotion|200 مل
جارنييه|Garnier|ماء ميسيلار|Micellar water|400 مل
||قطن|Cotton|100 جم
||أعواد قطن|Cotton buds|عبوة 100`,
'بحر وشمس|Beach & sun': `نيفيا صن|Nivea Sun|واقي شمس SPF 30|Sunscreen lotion SPF 30|200 مل
نيفيا صن|Nivea Sun|واقي شمس SPF 50|Sunscreen lotion SPF 50|200 مل
نيفيا صن|Nivea Sun|واقي شمس للأطفال SPF 50|Kids sunscreen SPF 50|200 مل
نيفيا صن|Nivea Sun|لوشن بعد الشمس|After-sun lotion|200 مل
جارنييه أمبر سولير|Garnier Ambre Solaire|واقي شمس SPF 50|Sunscreen SPF 50|200 مل
إيفا|Eva|صن آند سي واقي شمس SPF 50|Sun & Sea sunscreen SPF 50|200 مل
هاواين تروبيك|Hawaiian Tropic|زيت تان|Tanning oil|200 مل
لابيلو|Labello|مرطب شفايف|Lip balm|قطعة
أوف|Off!|طارد ناموس سبراي|Insect repellent spray|100 مل
||جل صبار|Aloe vera gel|عبوة
||شبشب بحر|Flip-flops|زوج
||فوطة بحر|Beach towel|قطعة
||نظارة سباحة|Swimming goggles|قطعة
||قناع وسنوركل|Mask and snorkel|طقم
||كيس مضاد للمية للموبايل|Waterproof phone pouch|قطعة
||كاب|Cap|قطعة
||عوامة|Swim ring|قطعة`,
'منظفات ومنزل|Cleaning & household': `أريال|Ariel|مسحوق أوتوماتيك|Automatic laundry powder|1 كجم,2.5 كجم
برسيل|Persil|مسحوق أوتوماتيك|Automatic laundry powder|1 كجم,2.5 كجم
برسيل|Persil|جل غسيل|Laundry gel|1 لتر
تايد|Tide|مسحوق أوتوماتيك|Automatic laundry powder|1 كجم
أوكسي|OXI|مسحوق أوتوماتيك|Automatic laundry powder|1 كجم
داوني|Downy|منعم ملابس|Fabric softener|1 لتر
كمفورت|Comfort|منعم ملابس|Fabric softener|1 لتر
فيري|Fairy|سائل أطباق|Dishwashing liquid|600 مل
بريل|Pril|سائل أطباق|Dishwashing liquid|600 مل
كلوركس|Clorox|كلور|Bleach|950 مل
ديتول|Dettol|مطهر|Antiseptic disinfectant|500 مل
جنرال|General|منظف أرضيات|Floor cleaner|730 مل
هاربيك|Harpic|منظف تواليت|Toilet cleaner|500 مل
ريد|Raid|مبيد حشري|Insect killer spray|300 مل
جليد|Glade|معطر جو|Air freshener|300 مل
فاين|Fine|ورق تواليت|Toilet paper|6 بكرات
فاين|Fine|مناديل مطبخ|Kitchen towel|2 بكرة
||سفنجة أطباق|Dish sponge|قطعة
||أكياس زبالة|Rubbish bags|عبوة
||ورق فويل|Aluminium foil|رول
||أكياس حفظ طعام|Food bags|عبوة
||أطباق ورق|Paper plates|عبوة
||أكواب بلاستيك|Plastic cups|عبوة
||ملاعق وشوك بلاستيك|Plastic cutlery|عبوة
بيك|BIC|ولاعة|Lighter|قطعة`,
'موبايل وإلكترونيات|Mobile & electronics': `ديوراسيل|Duracell|بطاريات AA|AA batteries|4 قطع
ديوراسيل|Duracell|بطاريات AAA|AAA batteries|4 قطع
إنرجايزر|Energizer|بطاريات AA|AA batteries|4 قطع
||شاحن موبايل|Phone charger|قطعة
||كابل USB-C|USB-C cable|قطعة
||كابل آيفون|Lightning cable|قطعة
||باور بانك|Power bank|قطعة
||سماعة سلك|Wired earphones|قطعة
||محول كهرباء للسفر|Travel plug adapter|قطعة
||كارت ميموري|Memory card|قطعة
فودافون|Vodafone|كارت شحن|Top-up card|فئات
أورنج|Orange|كارت شحن|Top-up card|فئات
اتصالات|e&|كارت شحن|Top-up card|فئات
وي|WE|كارت شحن|Top-up card|فئات`,
}

const PHARMACY = {
'إسعافات أولية|First aid': `هانزابلاست|Hansaplast|بلاستر جروح|Plasters|علبة 20
||شاش معقم|Sterile gauze|عبوة
||رباط ضاغط|Elastic bandage|قطعة
||شريط طبي|Medical tape|قطعة
بيتادين|Betadine|مطهر جروح|Antiseptic solution|60 مل,120 مل
||كحول طبي 70%|Rubbing alcohol 70%|120 مل
||قطن طبي|Medical cotton|100 جم
||ترمومتر ديجيتال|Digital thermometer|قطعة
||كمامات طبية|Face masks|علبة 50
||كمادات باردة|Cold pack|قطعة`,
'أدوية بدون روشتة|Over-the-counter medicines': `بانادول|Panadol|أقراص|Tablets 500 mg|شريط
بانادول|Panadol|إكسترا|Extra tablets|شريط
بانادول|Panadol|كولد آند فلو|Cold + Flu|شريط
بروفين|Brufen|أقراص 400|Tablets 400 mg|شريط
كتافلام|Cataflam|أقراص 50|Tablets 50 mg|شريط
ريهيدران|Rehydran|محلول معالجة الجفاف|Oral rehydration salts|علبة أكياس
جافيسكون|Gaviscon|مضاد حموضة شراب|Antacid liquid|عبوة
أنتينال|Antinal|كبسول|Capsules|علبة
درامينكس|Dramenex|أقراص دوار الحركة|Motion sickness tablets|شريط
كلاريتين|Claritine|أقراص حساسية|Allergy tablets|علبة
كونجستال|Congestal|أقراص برد|Cold tablets|شريط
ستربسلز|Strepsils|أقراص استحلاب|Lozenges|علبة
أوتريفين|Otrivin|بخاخ أنف|Nasal spray|عبوة
فينيستيل|Fenistil|جل لدغات|Gel for bites|عبوة
بانثينول|Panthenol|كريم|Cream|عبوة
ميبو|MEBO|مرهم حروق|Burn ointment|عبوة
فولتارين|Voltaren|إيمولجل|Emulgel|عبوة
ريفريش|Refresh|قطرة مرطبة للعين|Lubricating eye drops|عبوة`,
'فيتامينات ومكملات|Vitamins & supplements': `سي ريتارد|C-Retard|فيتامين سي|Vitamin C capsules|علبة
سنتروم|Centrum|فيتامينات متعددة|Multivitamins|علبة
||فيتامين د|Vitamin D|عبوة
||زنك|Zinc|عبوة
||أوميجا 3|Omega 3|عبوة
||ماغنسيوم|Magnesium|عبوة`,
'عناية ووقاية|Care & protection': `لاروش بوزيه|La Roche-Posay|أنثيليوس واقي شمس SPF 50|Anthelios sunscreen SPF 50+|50 مل
بيوديرما|Bioderma|فوتوديرم واقي شمس SPF 50|Photoderm sunscreen SPF 50+|40 مل
سيرافي|CeraVe|كريم مرطب|Moisturising cream|عبوة
سيتافيل|Cetaphil|غسول لطيف|Gentle cleanser|عبوة
رينيو|ReNu|محلول عدسات لاصقة|Contact lens solution|عبوة
ديوركس|Durex|واقي ذكري|Condoms|علبة 3,علبة 12
ديوركس|Durex|مزلق|Lubricant gel|عبوة
||اختبار حمل|Pregnancy test|قطعة
أكيو تشيك|Accu-Chek|شرائط قياس السكر|Glucose test strips|علبة
أومرون|Omron|جهاز قياس ضغط|Blood pressure monitor|قطعة`,
}

const cats = [], prods = []
for (const [service, data] of [['mart', MART], ['pharmacy', PHARMACY]]) {
  Object.entries(data).forEach(([head, body], i) => {
    const [car, cen] = head.split('|')
    cats.push({ s: service, ar: car, en: cen, sort: i + 1 })
    for (const line of body.trim().split('\n')) {
      const [bar, ben, par, pen, sizes] = line.split('|')
      for (const size of sizes.split(',')) {
        prods.push({ s: service, cat: car, brand: bar ? { ar: bar, en: ben } : null, name: { ar: par, en: pen }, size, rx: car === 'أدوية بدون روشتة' })
      }
    }
  })
}
const sql = `insert into sharm.categories (service_code, name, sort)
select x.s, jsonb_build_object('ar', x.ar, 'en', x.en), x.sort
from jsonb_to_recordset($c$${JSON.stringify(cats)}$c$::jsonb) as x(s text, ar text, en text, sort int)
where not exists (select 1 from sharm.categories c where c.service_code = x.s and c.name ->> 'ar' = x.ar);

insert into sharm.master_products (category_id, brand, name, size, needs_pharmacist)
select c.id, x.brand, x.name, x.size, x.rx
from jsonb_to_recordset($p$${JSON.stringify(prods)}$p$::jsonb) as x(s text, cat text, brand jsonb, name jsonb, size text, rx boolean)
join sharm.categories c on c.service_code = x.s and c.name ->> 'ar' = x.cat
where not exists (select 1 from sharm.master_products m where m.category_id = c.id and m.name ->> 'ar' = x.name ->> 'ar'
  and coalesce(m.brand ->> 'ar', '') = coalesce(x.brand ->> 'ar', '') and coalesce(m.size, '') = x.size);
`
writeFileSync('E:/madmona-app/sharm/data/_catalog.sql', sql)
console.log('categories', cats.length, '| products', prods.length, '| mart', prods.filter((p) => p.s === 'mart').length, '| pharmacy', prods.filter((p) => p.s === 'pharmacy').length)
