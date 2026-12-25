-- نص «مفيش نتيجة» للبحث في الخريطة، بالـ٩ لغات.
insert into sharm.translations (key, language_code, value) values
('no_results','ar',$s$مفيش نتيجة. جرّب اسم تاني.$s$),
('no_results','en',$s$No results. Try another name.$s$),
('no_results','ru',$s$Ничего не найдено. Попробуйте другое название.$s$),
('no_results','uk',$s$Нічого не знайдено. Спробуйте іншу назву.$s$),
('no_results','it',$s$Nessun risultato. Prova un altro nome.$s$),
('no_results','de',$s$Keine Treffer. Versuch einen anderen Namen.$s$),
('no_results','pl',$s$Brak wyników. Spróbuj innej nazwy.$s$),
('no_results','zh',$s$没有结果，换个名称试试。$s$),
('no_results','ja',$s$見つかりません。別の名前でお試しください。$s$)
on conflict (key, language_code) do update set value = excluded.value;
