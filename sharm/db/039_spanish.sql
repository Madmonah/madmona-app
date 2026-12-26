-- 039: اللغة الإسبانية (es) لغة عاشرة. متولّد من sharm/data/es_data.json (add_spanish.mjs).
insert into sharm.languages (code, name, dir, is_active, sort) values ('es', 'Español', 'ltr', true, 10) on conflict (code) do update set name = excluded.name, is_active = true;
insert into sharm.translations (key, language_code, value) values
('accept','es','Aceptar'),
('account_ready','es','Tu cuenta está activa. Ya puedes empezar a trabajar'),
('add','es','Añadir'),
('add_yours','es','Añade tu alojamiento o coche'),
('addr_required','es','Escribe tu hotel o dirección, o comparte tu ubicación, para que el pedido pueda llegarte.'),
('agency_offers','es','Ofertas de agencias de viajes'),
('air','es','Aire'),
('all','es','Todo'),
('all_orders','es','Todos mis pedidos'),
('approx_egp','es','unas {n} EGP'),
('automatic','es','Automático'),
('back','es','Atrás'),
('bad_dates','es','Revisa las fechas'),
('bedrooms','es','dormitorios'),
('book_now','es','Solicitar reserva'),
('book_sent','es','Solicitud de reserva enviada'),
('book_table','es','Reserva una mesa o una oferta'),
('book_wait','es','El propietario confirmará o rechazará, y la respuesta aparecerá aquí.'),
('brand','es','Madmona'),
('bs_accepted','es','Confirmada'),
('bs_cancelled','es','Cancelada'),
('bs_completed','es','Completada'),
('bs_new','es','Esperando confirmación'),
('bs_rejected','es','Rechazada por el propietario'),
('buy','es','Compra'),
('by_tariff','es','a la tarifa de taxi'),
('call','es','Llamar'),
('call_driver','es','Llamar al conductor'),
('call_store','es','Llamar a la tienda'),
('cancel','es','Cancelar'),
('cancel_order','es','Cancelar pedido'),
('cars_sub','es','Directamente de las oficinas de alquiler. Pagas al recoger.'),
('cars_title','es','Alquiler de coches en Sharm'),
('cart','es','Carrito'),
('cash_due','es','Efectivo a pagar'),
('checkout','es','Finalizar pedido'),
('choose_store','es','Elige una tienda'),
('closed_now','es','Cerrado ahora'),
('cod','es','Pago contra entrega'),
('cod_note','es','Pagas al repartidor cuando llegue tu pedido'),
('contact_owner','es','Teléfono del propietario'),
('copied','es','Copiado'),
('copy_link','es','Copiar enlace'),
('date_day','es','Fecha'),
('date_from','es','Desde'),
('date_to','es','Hasta'),
('deliver_to','es','Entregar en'),
('delivery','es','Entrega'),
('delivery_madmona','es','Entrega Madmona: propón tu precio, el conductor acepta o hace una contraoferta'),
('delivery_store','es','Entrega de la tienda'),
('discount','es','de descuento'),
('doc_approved','es','Aprobado'),
('doc_now','es','Obligatorio ahora'),
('doc_rejected','es','Rechazado, súbelo de nuevo'),
('docs_after','es','Los documentos son obligatorios después de {n} pedidos. Puedes subirlos ahora o más tarde.'),
('docs_due_msg','es','Has completado {n} pedidos. Sube tus documentos para seguir trabajando.'),
('docs_now_msg','es','Sube las fotos del vehículo para empezar a recibir solicitudes.'),
('documents','es','Documentos'),
('driver','es','Conductor'),
('driver_offers','es','Ofertas de conductores'),
('driver_pays_note','es','El conductor paga a la tienda y te cobra el pedido y la entrega'),
('edit_data','es','Editar datos'),
('egp','es','EGP'),
('em_ambulance','es','Ambulancia'),
('em_fire','es','Bomberos'),
('em_police','es','Policía'),
('em_tourist','es','Policía turística'),
('emergency','es','Números de emergencia'),
('empty_cart','es','Tu carrito está vacío'),
('err_generic','es','Algo salió mal. Inténtalo de nuevo.'),
('err_offer_low','es','El precio está por debajo del mínimo.'),
('err_phone','es','Introduce un número de móvil válido con prefijo de país.'),
('err_too_many','es','Demasiados pedidos en poco tiempo. Inténtalo más tarde.'),
('fare','es','Tarifa'),
('fee_note','es','La tienda te confirmará el coste de la entrega'),
('fill_required','es','Rellena los campos obligatorios'),
('find_btn','es','Buscar'),
('find_hint','es','¿Pediste desde otro teléfono o navegador? Introduce el código del pedido y el número de teléfono que usaste.'),
('find_none','es','Ningún pedido coincide con este código y número.'),
('find_order','es','Busca un pedido por su código'),
('finding_driver','es','Buscando conductor'),
('food_pick','es','Elige un restaurante o cafetería y pide de su carta'),
('food_sub','es','Reserva una mesa o un menú con precio por persona. Pagas en el local.'),
('food_title','es','Restaurantes y cafeterías'),
('free','es','Gratis'),
('free_entry','es','Entrada gratuita'),
('free_for_guests','es','Gratis para huéspedes'),
('from_fee','es','Desde {n} USD por trayecto'),
('from_place','es','Desde'),
('going_to','es','Destino'),
('guests','es','huéspedes'),
('guide_free_t','es','Entrada gratuita'),
('guide_money_b','es','Todo en Madmona se paga en efectivo a la entrega o a la llegada, sin nada por adelantado. Los precios están en libras egipcias con el equivalente en tu moneda al tipo del Banco Central.'),
('guide_money_t','es','Dinero'),
('guide_need_t','es','Si necesitas algo'),
('guide_ride_b','es','Elige cualquier lugar en el mapa y pide un viaje hasta allí. El precio sigue la tarifa de taxi: {flag} EGP de bajada de bandera + {km} EGP por km, y lo ves antes de pedir. Puedes subirlo, y sigues al conductor en el mapa hasta que llegue.'),
('guide_ride_t','es','Cómo moverse'),
('guide_sea_t','es','Mar y buceo'),
('guide_sub','es','Lo que necesitas en Sharm: números de emergencia, dinero y transporte, y los lugares que merece la pena ver.'),
('h1','es','¿Qué necesitas en Sharm?'),
('have_voucher','es','¿Tienes un código de bono?'),
('here','es','Tu ubicación'),
('hotel','es','Hotel o dirección'),
('hotel_services','es','Servicios en este lugar'),
('install_btn','es','Instalar la app'),
('install_done','es','La app está instalada en este teléfono.'),
('install_ios','es','En iPhone: toca el botón Compartir en Safari y luego «Añadir a pantalla de inicio».'),
('install_other','es','En el menú del navegador elige «Instalar aplicación» o «Añadir a pantalla de inicio».'),
('install_tab','es','App'),
('install_title','es','Consigue la app de Madmona'),
('items_count','es','artículos'),
('join_cta','es','Únete como proveedor de servicios o conductor'),
('join_sub','es','Elige tu tipo de negocio'),
('join_title','es','Registra tu negocio en Madmona'),
('kind_booking','es','Reserva'),
('kind_order','es','Pedido'),
('kind_ride','es','Viaje'),
('later','es','Obligatorio, puedes subirlo más tarde'),
('location_set','es','Ubicación fijada'),
('manual','es','Manual'),
('map_search','es','Buscar lugares'),
('me','es','Mi ubicación'),
('menu_other','es','Más artículos'),
('min_stay','es','Mínimo {n}'),
('my_bookings','es','Tus reservas'),
('my_vouchers','es','Mis bonos'),
('nav_account','es','Cuenta'),
('nav_home','es','Inicio'),
('nav_map','es','Mapa'),
('nav_orders','es','Mis pedidos'),
('new_order','es','Pedir de nuevo'),
('no_driver','es','Ningún conductor ha aceptado todavía. Sube el precio de la entrega o cancela el pedido.'),
('no_listings','es','Aún no hay ofertas aquí. Si tienes algo para alquilar, añádelo ahora.'),
('no_menus','es','Ningún restaurante o cafetería ha publicado su carta todavía. Puedes reservar una mesa o registrar tu propio local.'),
('no_results','es','Sin resultados. Prueba con otro nombre.'),
('no_stores','es','Aún no hay tiendas abiertas aquí. Próximamente.'),
('not_available','es','No disponible en estas fechas'),
('notes','es','Notas para la tienda'),
('notify_denied','es','Las notificaciones están bloqueadas en los ajustes del navegador. Permítelas para este sitio para que podamos avisarte.'),
('notify_enable','es','Activa las notificaciones para avisarte en cuanto se confirme tu pedido'),
('notify_ios','es','En iPhone: añade la app a tu pantalla de inicio desde la pestaña App y ábrela desde allí para que funcionen las notificaciones.'),
('notify_on','es','Las notificaciones están activadas. Te avisaremos de cualquier novedad de tu pedido.'),
('offer_delivery','es','Tu oferta por la entrega'),
('open_dashboard','es','Abrir tu panel'),
('open_map','es','Abrir el mapa de la ciudad'),
('optional','es','Opcional'),
('order_browse','es','Pide algo'),
('order_code','es','Número de pedido'),
('order_from_here','es','Pedir aquí'),
('order_items','es','Artículos'),
('order_sent','es','Tu pedido se ha enviado a la tienda'),
('order_status','es','Estado del pedido'),
('orders_empty','es','Aún no hay pedidos. Cada pedido, viaje o reserva que hagas aparece aquí y puedes seguirlo en directo.'),
('orders_now','es','En curso'),
('orders_past','es','Anteriores'),
('paid_by_voucher','es','Pagado con bono'),
('pay_arrival','es','Pagas a la llegada. No se paga nada en el sitio.'),
('pay_driver','es','Pagas al conductor en efectivo'),
('pay_with_voucher','es','Pagar con el bono'),
('per_day','es','por día'),
('per_night','es','por noche'),
('per_person','es','por persona'),
('pickup','es','Punto de recogida'),
('place_order','es','Hacer pedido'),
('places','es','lugares'),
('price_from','es','Desde {n}'),
('promo_go','es','Pedir'),
('promo_sub','es','Propón tu precio. El conductor acepta o hace una contraoferta.'),
('promo_title','es','Un viaje desde o hasta donde estás'),
('raise_offer','es','Subir oferta'),
('rates_cbe','es','Tipo oficial del Banco Central de Egipto'),
('rates_cross','es','* Calculado a partir del tipo oficial del dólar y del tipo mundial'),
('rates_market','es','Tipo del mercado mundial, no el del Banco Central'),
('rates_title','es','Tipos de cambio de hoy'),
('ref_fare','es','Tarifa de referencia (aprox.)'),
('request_ride','es','Pedir el viaje'),
('required','es','Obligatorio'),
('review','es','Escribir una reseña'),
('ride','es','Ir aquí'),
('room','es','Número de habitación'),
('rs_accepted','es','El conductor va hacia ti'),
('rs_cancelled','es','Viaje cancelado'),
('rs_done','es','Has llegado'),
('rs_returned','es','Pedido devuelto a la tienda'),
('rs_returning','es','El conductor está devolviendo el pedido a la tienda'),
('rs_searching','es','Buscando conductor'),
('rs_started','es','Viaje iniciado'),
('rx_note','es','El farmacéutico revisará este artículo antes de la entrega'),
('save_qr','es','Guardar la imagen del QR'),
('sea','es','Mar'),
('search','es','Busca lugares, comida o servicios'),
('seats','es','plazas'),
('see_all_map','es','Todo en el mapa'),
('sell','es','Venta'),
('send_application','es','Enviar solicitud'),
('sending','es','Enviando tu pedido...'),
('share_cta','es','Comparte y gana'),
('share_device_note','es','Queda vinculado a su teléfono, no a su número: en cuanto abra tu enlace o escanee tu código en su teléfono, queda vinculado a ti.'),
('share_devices','es','Teléfonos añadidos a través de ti'),
('share_due','es','Ganancias pendientes de pago'),
('share_half','es','Recibes la mitad de la comisión de Madmona por cada persona añadida a través de ti, durante {d} días.'),
('share_how','es','Recibes el {p}% de la comisión de Madmona por cada persona que se una desde tu enlace, durante {d} días desde que se une.'),
('share_make','es','Crear mi código para compartir'),
('share_msg','es','Madmona Sharm El Sheikh: viajes, habitaciones de hotel, excursiones, supermercado, farmacia y el mapa de la ciudad.'),
('share_paid','es','Pagado a ti'),
('share_pending','es','Ganancias a la espera de que se cobre la comisión'),
('share_people','es','Personas que llegaron desde tu enlace'),
('share_send','es','Enviar el enlace'),
('share_title','es','Comparte Madmona y gana'),
('show_all','es','Ver todo'),
('sign_in_google','es','Iniciar sesión con Google'),
('sign_in_note','es','Con esta cuenta de Google abrirás tu panel'),
('sign_out','es','Cerrar sesión'),
('soft','es','Apertura de prueba'),
('soon','es','Pronto'),
('st_accepted','es','La tienda aceptó y lo está preparando'),
('st_active','es','Activo'),
('st_cancelled','es','Pedido cancelado'),
('st_delivered','es','Pedido entregado'),
('st_new','es','Esperando a que la tienda acepte'),
('st_on_the_way','es','Tu pedido está en camino'),
('st_pending','es','Esperando activación'),
('st_rejected','es','La tienda rechazó el pedido'),
('st_returned','es','Pedido devuelto a la tienda'),
('st_returning','es','El pedido vuelve a la tienda'),
('stays_here','es','Habitaciones y alojamientos en alquiler aquí'),
('stays_sub','es','Directamente del propietario o agente. Pagas a la llegada.'),
('stays_title','es','Habitaciones de hotel y alojamientos en alquiler'),
('stp_arrived','es','Llegó'),
('stp_coming','es','En camino'),
('stp_done','es','Entregado'),
('stp_prep','es','Preparando'),
('stp_search','es','Buscando'),
('stp_sent','es','Enviado'),
('stp_trip','es','En el viaje'),
('stp_way','es','En camino'),
('sub_apartment','es','Apartamento con servicios'),
('sub_chalet','es','Chalet'),
('sub_city','es','Visita a la ciudad'),
('sub_diving','es','Buceo y snorkel'),
('sub_economy','es','Económico'),
('sub_hotel_room','es','Habitación de hotel'),
('sub_night','es','Espectáculo nocturno'),
('sub_safari','es','Safari'),
('sub_sea','es','Excursión en barco'),
('sub_sedan','es','Sedán'),
('sub_set_menu','es','Menú cerrado'),
('sub_studio','es','Estudio'),
('sub_suv','es','SUV'),
('sub_table','es','Reserva de mesa'),
('sub_van','es','Furgoneta / minibús'),
('sub_villa','es','Villa'),
('tagline','es','Una idea nacida en El Cairo. Elegimos Sharm El Sheikh para empezar.'),
('tariff_line','es','Tarifa de taxi: {flag} de bajada de bandera + {rate} por km × {km} km'),
('tariff_need_loc','es','Comparte tu ubicación o elige tu hotel de la lista, y el precio se calcula a la tarifa de taxi.'),
('tariff_plus','es','Puedes añadir a la tarifa para que un conductor acepte antes.'),
('taxi_ref','es','Para comparar, la tarifa orientativa de taxi: {flag} EGP de bajada de bandera + {km} EGP por km.'),
('tile_guide','es','Guía del turista'),
('tile_places','es','Lugares de la ciudad'),
('total','es','Total'),
('track_follow','es','Seguir'),
('trending','es','Tendencias ahora'),
('trips_sub','es','Directamente del organizador, con precio por persona. Pagas en la excursión.'),
('trips_title','es','Excursiones y noches en Sharm'),
('trk_courier','es','Tu pedido está en camino: faltan {km} km, unos {min} min'),
('trk_driver_to_you','es','El conductor está a {km} km, unos {min} min'),
('trk_last_seen','es','Última ubicación hace {min} min'),
('trk_no_loc','es','La ubicación del conductor no se muestra ahora. Llámale.'),
('trk_store_delivers','es','La tienda entrega este pedido por su cuenta.'),
('trk_to_dest','es','Faltan {km} km, unos {min} min'),
('trk_to_store','es','El conductor va a la tienda a recoger tu pedido y luego hacia ti.'),
('trk_wait_driver','es','En cuanto un conductor acepte, lo verás aquí en el mapa.'),
('under_review','es','Madmona está revisando tu solicitud'),
('upload','es','Subir una foto'),
('uploaded','es','Subido'),
('uploading','es','Subiendo...'),
('usd','es','USD'),
('use_location','es','Usar mi ubicación'),
('view_cart','es','Ver carrito'),
('voucher_add','es','Añadir'),
('voucher_bad','es','Este código no es un bono activo aquí.'),
('voucher_balance','es','Saldo del bono'),
('voucher_buy','es','Conseguir este bono'),
('voucher_code','es','Código del bono'),
('voucher_deal','es','Paga {price}, recibe {value} de saldo'),
('voucher_pending','es','Paga {price} en {place} y da este código; ellos activan el bono. Después pagas tus pedidos con él en la app.'),
('vouchers','es','Bonos'),
('vs_active','es','Activo'),
('vs_cancelled','es','Cancelado'),
('vs_pending','es','Esperando pago y activación'),
('vs_used','es','Agotado'),
('website','es','Sitio web'),
('with_driver','es','Con conductor'),
('your_currency','es','Mostrar precios en'),
('your_data','es','Tus datos'),
('your_name','es','Tu nombre'),
('your_offer','es','Propón tu precio'),
('your_phone','es','Número de móvil con prefijo de país')
on conflict (key, language_code) do update set value = excluded.value;
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Traslado al aeropuerto') where code = 'airport_shuttle';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Animación y espectáculos') where code = 'animation';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Parque acuático') where code = 'aqua_park';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Bar') where code = 'bar';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Transporte a la playa') where code = 'beach_shuttle';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Toallas de playa') where code = 'beach_towels';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Gimnasio') where code = 'gym';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Club infantil') where code = 'kids_club';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Aparcamiento') where code = 'parking';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Piscina') where code = 'pool';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Playa privada') where code = 'private_beach';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Restaurante') where code = 'restaurant';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Spa') where code = 'spa';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Tumbonas y sombrillas') where code = 'sunbeds';
update sharm.amenities set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Wi-Fi') where code = 'wifi';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Refrescos') where name ->> 'en' = 'Soft drinks';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Agua') where name ->> 'en' = 'Water';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Móvil y electrónica') where name ->> 'en' = 'Mobile & electronics';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Té, café y azúcar') where name ->> 'en' = 'Tea, coffee & sugar';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Cuidado personal') where name ->> 'en' = 'Personal care';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Playa y sol') where name ->> 'en' = 'Beach & sun';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Snacks y dulces') where name ->> 'en' = 'Snacks & sweets';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Panadería') where name ->> 'en' = 'Bakery';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Cuidado y protección') where name ->> 'en' = 'Care & protection';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Limpieza y hogar') where name ->> 'en' = 'Cleaning & household';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Carne y congelados') where name ->> 'en' = 'Meat & frozen';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Vitaminas y suplementos') where name ->> 'en' = 'Vitamins & supplements';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Zumos y bebidas energéticas') where name ->> 'en' = 'Juices & energy drinks';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Medicamentos sin receta') where name ->> 'en' = 'Over-the-counter medicines';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Lácteos y huevos') where name ->> 'en' = 'Dairy & eggs';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Primeros auxilios') where name ->> 'en' = 'First aid';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Despensa y cocina') where name ->> 'en' = 'Groceries & cooking';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Bebé') where name ->> 'en' = 'Baby';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Desayuno y conservas') where name ->> 'en' = 'Breakfast & canned food';
update sharm.categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Fruta y verdura') where name ->> 'en' = 'Fruit & vegetables';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Lugares de interés') where code = 'sight';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Hoteles y resorts') where code = 'hotel';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Restaurantes') where code = 'restaurant';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Cafeterías y bares') where code = 'cafe';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Supermercados') where code = 'supermarket';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Tiendas') where code = 'shop';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Farmacias') where code = 'pharmacy';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Ocio y diversión') where code = 'fun';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Playas') where code = 'beach';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Buceo') where code = 'diving';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Bancos y cambio') where code = 'exchange';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Operadores de móvil') where code = 'telecom';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Hospitales y clínicas') where code = 'hospital';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Policía') where code = 'police';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Gasolineras') where code = 'fuel';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Aeropuerto y transporte') where code = 'transport';
update sharm.place_categories set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Otros lugares') where code = 'other';
update sharm.services set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Mart') where code = 'mart';
update sharm.services set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Viaje') where code = 'ride';
update sharm.services set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Viaje a la tienda') where code = 'shop_trip';
update sharm.services set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Farmacia') where code = 'pharmacy';
update sharm.services set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Restaurantes') where code = 'food';
update sharm.services set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Entrega de pedido') where code = 'delivery';
update sharm.services set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Chalets y habitaciones') where code = 'stays';
update sharm.services set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Alquiler de coches') where code = 'car_rental';
update sharm.services set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Excursiones y noches') where code = 'trips';
update sharm.provider_kinds set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Cafetería') where code = 'cafe';
update sharm.provider_kinds set blurb = coalesce(blurb, '{}'::jsonb) || jsonb_build_object('es', 'Pedidos y reservas') where code = 'cafe';
update sharm.provider_kinds set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Conductor') where code = 'driver';
update sharm.provider_kinds set blurb = coalesce(blurb, '{}'::jsonb) || jsonb_build_object('es', 'Viajes y entrega de pedidos a un precio que acuerdas con el cliente') where code = 'driver';
update sharm.provider_kinds set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Farmacia') where code = 'pharmacy';
update sharm.provider_kinds set blurb = coalesce(blurb, '{}'::jsonb) || jsonb_build_object('es', 'El catálogo está listo: pon precios y recibe pedidos') where code = 'pharmacy';
update sharm.provider_kinds set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Organizador de excursiones') where code = 'trip_operator';
update sharm.provider_kinds set blurb = coalesce(blurb, '{}'::jsonb) || jsonb_build_object('es', 'Excursiones en barco, safari, buceo y espectáculos nocturnos') where code = 'trip_operator';
update sharm.provider_kinds set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Restaurante') where code = 'restaurant';
update sharm.provider_kinds set blurb = coalesce(blurb, '{}'::jsonb) || jsonb_build_object('es', 'Pedidos a domicilio y reservas de mesa') where code = 'restaurant';
update sharm.provider_kinds set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Supermercado') where code = 'supermarket';
update sharm.provider_kinds set blurb = coalesce(blurb, '{}'::jsonb) || jsonb_build_object('es', 'El catálogo está listo: pon precios y recibe pedidos') where code = 'supermarket';
update sharm.provider_kinds set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Propietario de chalet o habitación de hotel') where code = 'host';
update sharm.provider_kinds set blurb = coalesce(blurb, '{}'::jsonb) || jsonb_build_object('es', 'Añade tu alojamiento con fotos y precio, y recibe solicitudes de reserva') where code = 'host';
update sharm.provider_kinds set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Agente de alquileres') where code = 'broker';
update sharm.provider_kinds set blurb = coalesce(blurb, '{}'::jsonb) || jsonb_build_object('es', 'Añade los alojamientos que gestionas y recibe solicitudes de reserva') where code = 'broker';
update sharm.provider_kinds set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Agencia de viajes') where code = 'travel_agency';
update sharm.provider_kinds set blurb = coalesce(blurb, '{}'::jsonb) || jsonb_build_object('es', 'Ofrece tus precios y descuentos para estancias en hoteles') where code = 'travel_agency';
update sharm.provider_kinds set name = coalesce(name, '{}'::jsonb) || jsonb_build_object('es', 'Oficina de alquiler de coches') where code = 'car_rental';
update sharm.provider_kinds set blurb = coalesce(blurb, '{}'::jsonb) || jsonb_build_object('es', 'Añade tus coches con precio por día y recibe solicitudes de alquiler') where code = 'car_rental';
update sharm.cities set name = name || jsonb_build_object('es', 'Sharm El Sheikh') where name ->> 'en' = 'Sharm El Sheikh';
