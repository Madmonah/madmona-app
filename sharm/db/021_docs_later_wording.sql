-- الحساب بقى بيشتغل فورًا من غير تفعيل، فوصف المستند المؤجل (زي الفيش) بقى «ترفعه بعدين» بدل «بعد التفعيل».
insert into sharm.translations (key, language_code, value) values
 ('later', 'ar', 'مطلوب، وتقدر ترفعه بعدين'),
 ('later', 'en', 'Required, you can upload it later'),
 ('later', 'ru', 'Обязательно, можно загрузить позже'),
 ('later', 'uk', 'Обов''язково, можна завантажити пізніше'),
 ('later', 'it', 'Obbligatorio, puoi caricarlo più tardi'),
 ('later', 'de', 'Erforderlich, kann später hochgeladen werden'),
 ('later', 'pl', 'Wymagane, można przesłać później'),
 ('later', 'zh', '必填，可稍后上传'),
 ('later', 'ja', '必須（後でアップロード可）')
on conflict (key, language_code) do update set value = excluded.value;
