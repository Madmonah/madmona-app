-- إصلاح: نص «التريند» اتحفظ بحروف بايظة لما اتكتب من سطر أوامر PowerShell. ده النص الصح.
insert into sharm.translations (key, language_code, value) values
  ('trending','ar','الأكتر زيارة دلوقتي'),
  ('trending','en','Trending now'),
  ('trending','ru','Популярно сейчас'),
  ('trending','uk','Популярне зараз'),
  ('trending','it','Di tendenza ora'),
  ('trending','de','Jetzt im Trend'),
  ('trending','pl','Popularne teraz'),
  ('trending','zh','当前热门'),
  ('trending','ja','今人気のスポット')
on conflict (key, language_code) do update set value = excluded.value;
