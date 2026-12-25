-- نصوص: المجاني والأسعار على الخريطة، والتسجيل السهل (مترجمة في الشات). {n} بيتبدّل برقم في الواجهة.
insert into sharm.translations (key, language_code, value)
select k.key, l.lang, l.vals ->> (k.ord::int - 1)
from unnest(array['free','free_entry','free_for_guests','hotel_services','price_from','account_ready','docs_after','docs_due_msg']) with ordinality as k(key, ord)
cross join (values
 ('ar', $j$["مجاني","الدخول مجاني","ببلاش للنزيل","خدمات المكان","يبدأ من {n}","حسابك شغال. ابدأ شغلك دلوقتي","المستندات مطلوبة بعد {n} طلبات. تقدر ترفعها دلوقتي أو بعدين.","كمّلت {n} طلبات. ارفع مستنداتك عشان تكمّل شغل."]$j$::jsonb),
 ('en', $j$["Free","Free entry","Free for guests","Services at this place","From {n}","Your account is active. You can start working now","Documents are required after {n} orders. You can upload them now or later.","You have completed {n} orders. Upload your documents to keep working."]$j$::jsonb),
 ('ru', $j$["Бесплатно","Вход бесплатный","Бесплатно для гостей","Услуги на месте","От {n}","Ваш аккаунт активен. Можно начинать работу","Документы потребуются после {n} заказов. Их можно загрузить сейчас или позже.","Вы выполнили {n} заказов. Загрузите документы, чтобы продолжить работу."]$j$::jsonb),
 ('uk', $j$["Безкоштовно","Вхід безкоштовний","Безкоштовно для гостей","Послуги на місці","Від {n}","Ваш акаунт активний. Можна починати роботу","Документи знадобляться після {n} замовлень. Їх можна завантажити зараз або пізніше.","Ви виконали {n} замовлень. Завантажте документи, щоб продовжити роботу."]$j$::jsonb),
 ('it', $j$["Gratis","Ingresso gratuito","Gratis per gli ospiti","Servizi della struttura","Da {n}","Il tuo account è attivo. Puoi iniziare a lavorare subito","I documenti sono richiesti dopo {n} ordini. Puoi caricarli ora o più tardi.","Hai completato {n} ordini. Carica i documenti per continuare a lavorare."]$j$::jsonb),
 ('de', $j$["Kostenlos","Eintritt frei","Kostenlos für Gäste","Angebote vor Ort","Ab {n}","Ihr Konto ist aktiv. Sie können sofort loslegen","Dokumente werden nach {n} Aufträgen benötigt. Sie können sie jetzt oder später hochladen.","Sie haben {n} Aufträge abgeschlossen. Laden Sie Ihre Dokumente hoch, um weiterzuarbeiten."]$j$::jsonb),
 ('pl', $j$["Za darmo","Wstęp wolny","Za darmo dla gości","Usługi na miejscu","Od {n}","Twoje konto jest aktywne. Możesz zacząć pracę od razu","Dokumenty są wymagane po {n} zamówieniach. Możesz je przesłać teraz lub później.","Masz już {n} zamówień. Prześlij dokumenty, aby pracować dalej."]$j$::jsonb),
 ('zh', $j$["免费","免费入场","住客免费","场所服务","{n} 起","您的账号已激活，现在就可以开始接单","完成 {n} 单后需要上传证件，您可以现在或之后上传。","您已完成 {n} 单，请上传证件后继续接单。"]$j$::jsonb),
 ('ja', $j$["無料","入場無料","宿泊者は無料","施設のサービス","{n} から","アカウントは有効です。すぐに始められます","{n} 件の注文後に書類が必要です。今でも後でもアップロードできます。","{n} 件の注文を完了しました。続けるには書類をアップロードしてください。"]$j$::jsonb)
) as l(lang, vals)
on conflict (key, language_code) do update set value = excluded.value;
