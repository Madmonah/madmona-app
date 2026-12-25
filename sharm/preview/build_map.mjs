// يبني نموذج الخريطة (ملف HTML واحد) من بيانات القاعدة الجديدة: sharm/preview/map.html
// التشغيل: node sharm/preview/build_map.mjs   (بعد تصدير places_preview.json و cats_preview.json)
import { readFileSync, writeFileSync } from 'node:fs'

const DIR = 'E:/madmona-app/sharm/preview'
const read = (f) => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8').replace(/^\uFEFF/, ''))
const places = read('places_preview.json')
const cats = read('cats_preview.json')

const LANGS = [['ar', 'العربية'], ['en', 'English'], ['ru', 'Русский'], ['uk', 'Українська'], ['it', 'Italiano'], ['de', 'Deutsch'], ['pl', 'Polski'], ['zh', '中文'], ['ja', '日本語']]
const T = {
  ar: { tagline: 'فكرة ابتدت في القاهرة، واخترنا شرم الشيخ للانطلاق', soft: 'افتتاح تجريبي', all: 'الكل', call: 'اتصل', website: 'الموقع', ride: 'توصيلة لهنا', review: 'اكتب تقييم', upload: 'ارفع صورة أو فيديو', soon: 'قريبًا', search: 'دوّر على مكان', places: 'مكان', city: 'شرم الشيخ' },
  en: { tagline: 'An idea born in Cairo. We chose Sharm El Sheikh to launch.', soft: 'Soft opening', all: 'All', call: 'Call', website: 'Website', ride: 'Ride here', review: 'Write a review', upload: 'Add a photo or video', soon: 'Soon', search: 'Search places', places: 'places', city: 'Sharm El Sheikh' },
  ru: { tagline: 'Идея родилась в Каире. Для запуска мы выбрали Шарм-эль-Шейх.', soft: 'Пробное открытие', all: 'Все', call: 'Позвонить', website: 'Сайт', ride: 'Поехать сюда', review: 'Оставить отзыв', upload: 'Добавить фото или видео', soon: 'Скоро', search: 'Поиск мест', places: 'мест', city: 'Шарм-эль-Шейх' },
  uk: { tagline: 'Ідея народилася в Каїрі. Для запуску ми обрали Шарм-ель-Шейх.', soft: 'Пробне відкриття', all: 'Усі', call: 'Зателефонувати', website: 'Сайт', ride: 'Поїхати сюди', review: 'Залишити відгук', upload: 'Додати фото або відео', soon: 'Скоро', search: 'Пошук місць', places: 'місць', city: 'Шарм-ель-Шейх' },
  it: { tagline: 'Un’idea nata al Cairo. Abbiamo scelto Sharm el-Sheikh per partire.', soft: 'Apertura di prova', all: 'Tutti', call: 'Chiama', website: 'Sito', ride: 'Portami qui', review: 'Scrivi una recensione', upload: 'Aggiungi foto o video', soon: 'Presto', search: 'Cerca un luogo', places: 'luoghi', city: 'Sharm el-Sheikh' },
  de: { tagline: 'Eine Idee aus Kairo. Für den Start haben wir Scharm El-Scheich gewählt.', soft: 'Soft Opening', all: 'Alle', call: 'Anrufen', website: 'Website', ride: 'Hierhin fahren', review: 'Bewertung schreiben', upload: 'Foto oder Video hinzufügen', soon: 'Bald', search: 'Orte suchen', places: 'Orte', city: 'Scharm El-Scheich' },
  pl: { tagline: 'Pomysł narodził się w Kairze. Na start wybraliśmy Szarm el-Szejk.', soft: 'Otwarcie próbne', all: 'Wszystkie', call: 'Zadzwoń', website: 'Strona', ride: 'Jedź tutaj', review: 'Napisz opinię', upload: 'Dodaj zdjęcie lub wideo', soon: 'Wkrótce', search: 'Szukaj miejsc', places: 'miejsc', city: 'Szarm el-Szejk' },
  zh: { tagline: '诞生于开罗的想法，我们选择从沙姆沙伊赫起步。', soft: '试运营', all: '全部', call: '拨打电话', website: '网站', ride: '去这里', review: '写评价', upload: '添加照片或视频', soon: '即将推出', search: '搜索地点', places: '个地点', city: '沙姆沙伊赫' },
  ja: { tagline: 'カイロで生まれたアイデア。スタートの地にシャルム・エル・シェイクを選びました。', soft: 'プレオープン', all: 'すべて', call: '電話する', website: 'ウェブサイト', ride: 'ここへ行く', review: 'レビューを書く', upload: '写真・動画を追加', soon: '近日公開', search: '場所を検索', places: '件', city: 'シャルム・エル・シェイク' },
}
const COLORS = { sight: '#7A4E12', hotel: '#3D5A80', restaurant: '#9A3D0B', cafe: '#5B3F8C', supermarket: '#2B4521', shop: '#6B705C', pharmacy: '#1F6F78', fun: '#B5179E', beach: '#0077B6', diving: '#023E8A', exchange: '#4A4E69', telecom: '#C1121F', hospital: '#D00000', police: '#1B263B', fuel: '#6C584C', transport: '#495057', other: '#868E96' }
const ME = { ar: 'موقعي', en: 'My location', ru: 'Где я', uk: 'Де я', it: 'La mia posizione', de: 'Mein Standort', pl: 'Moja lokalizacja', zh: '我的位置', ja: '現在地' }
for (const k of Object.keys(ME)) T[k].me = ME[k]
const safe = (o) => JSON.stringify(o).replace(/</g, '\\u003c')

const page = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>مضمونة — خريطة شرم الشيخ (نموذج)</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  :root { --green: #2B4521; --orange: #FA8125; --ink: #16201A; --mut: #55605A; --line: #E4E7E2; }
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; }
  body { font-family: 'IBM Plex Sans Arabic', system-ui, 'Segoe UI', Tahoma, sans-serif; color: var(--ink); display: flex; flex-direction: column; }
  header { background: var(--green); color: #fff; padding: 10px 14px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  header img { width: 40px; height: 40px; border-radius: 10px; }
  .brand { flex: 1; min-width: 180px; }
  .brand b { font-size: 17px; display: block; }
  .brand span { font-size: 12px; color: #DCE6D6; }
  .badge { background: var(--orange); color: var(--ink); font-weight: 700; font-size: 12px; padding: 5px 12px; border-radius: 20px; white-space: nowrap; }
  select { height: 40px; border-radius: 10px; border: 0; padding: 0 10px; font: inherit; font-size: 14px; background: #fff; color: var(--ink); }
  .bar { background: #fff; border-bottom: 1px solid var(--line); padding: 8px 14px; display: flex; flex-direction: column; gap: 8px; }
  .bar input { height: 44px; border: 1px solid #C9CFC6; border-radius: 12px; padding: 0 14px; font: inherit; font-size: 15px; width: 100%; }
  .chips { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 2px; }
  .chips button { height: 40px; padding: 0 14px; border-radius: 20px; border: 1px solid #C9CFC6; background: #fff; color: var(--ink); font: inherit; font-size: 13px; font-weight: 600; white-space: nowrap; flex-shrink: 0; cursor: pointer; display: flex; align-items: center; gap: 6px; }
  .chips button.on { background: var(--green); border-color: var(--green); color: #fff; }
  .dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
  #map { flex: 1; min-height: 0; }
  #sheet { position: absolute; left: 12px; right: 12px; bottom: 12px; max-width: 460px; margin: 0 auto; background: #fff; border-radius: 18px; box-shadow: 0 6px 24px rgba(0,0,0,.25); padding: 14px; z-index: 1000; display: none; max-height: 62vh; overflow-y: auto; }
  #sheet h2 { margin: 0; font-size: 18px; padding-inline-end: 44px; }
  #sheet .cat { font-size: 12px; color: var(--mut); margin-top: 2px; }
  #sheet p { margin: 10px 0 0; font-size: 14px; line-height: 1.7; }
  #sheet .photos { display: flex; gap: 8px; overflow-x: auto; margin-top: 10px; }
  #sheet .photos a { flex-shrink: 0; }
  #sheet .photos img { height: 120px; border-radius: 12px; display: block; }
  #sheet .credit { font-size: 11px; color: var(--mut); margin-top: 4px; }
  #sheet .rows { margin-top: 10px; font-size: 13px; color: #3F4A43; line-height: 1.9; word-break: break-word; }
  #sheet .links { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
  #sheet .links a { height: 40px; padding: 0 14px; border-radius: 12px; background: #F1F5EE; color: var(--green); font-size: 13px; font-weight: 700; display: flex; align-items: center; text-decoration: none; }
  #sheet .acts { display: grid; grid-template-columns: 1fr; gap: 8px; margin-top: 12px; }
  #sheet .acts button { height: 46px; border-radius: 12px; border: 0; font: inherit; font-size: 14px; font-weight: 700; background: #EEEDE6; color: #3F4A43; display: flex; align-items: center; justify-content: center; gap: 8px; }
  #sheet .acts button small { background: var(--orange); color: var(--ink); border-radius: 10px; padding: 1px 8px; font-size: 11px; }
  #close { position: absolute; top: 8px; inset-inline-end: 8px; width: 40px; height: 40px; border-radius: 50%; border: 0; background: #F1F2EE; font-size: 20px; cursor: pointer; color: var(--ink); }
  #count { font-size: 12px; color: var(--mut); }
  #me { height: 40px; padding: 0 16px; border-radius: 20px; border: 0; background: var(--green); color: #fff; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; white-space: nowrap; }
</style>
</head>
<body>
<header>
  <img src="../../public/madmona-logo.png" alt="مضمونة">
  <div class="brand"><b id="cityname"></b><span id="tagline"></span></div>
  <span class="badge" id="soft"></span>
  <select id="lang" aria-label="Language"></select>
</header>
<div class="bar">
  <input id="q" type="search">
  <div class="chips" id="chips"></div>
  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div id="count"></div><button id="me"></button></div>
</div>
<div id="map"></div>
<div id="sheet"><button id="close" aria-label="Close">×</button><div id="body"></div></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
var PLACES = ${safe(places)};
var CATS = ${safe(cats)};
var T = ${safe(T)};
var LANGS = ${safe(LANGS)};
var COLORS = ${safe(COLORS)};
var lang = 'ar', cat = 'all', q = '';
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function pick(o) { if (!o) return ''; return o[lang] || o.en || o.ar || o['default'] || o[Object.keys(o)[0]] || ''; }
function catName(c) { for (var i = 0; i < CATS.length; i++) if (CATS[i].code === c) return pick(CATS[i].name); return c; }
var map = L.map('map', { preferCanvas: true }).setView([27.915, 34.33], 12);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
var layer = L.layerGroup().addTo(map);
function draw() {
  layer.clearLayers();
  var n = 0, needle = q.trim().toLowerCase();
  PLACES.forEach(function (p) {
    if (cat !== 'all' && p.c !== cat) return;
    if (needle) { var hay = Object.keys(p.n).map(function (k) { return p.n[k]; }).join(' ').toLowerCase(); if (hay.indexOf(needle) < 0) return; }
    n++;
    var rich = p.d || p.m;
    L.circleMarker([p.lat, p.lng], { radius: rich ? 8 : 6, color: '#fff', weight: 1.5, fillColor: COLORS[p.c] || '#868E96', fillOpacity: 0.95 }).addTo(layer).on('click', function () { show(p); });
  });
  document.getElementById('count').textContent = n + ' ' + T[lang].places;
}
function show(p) {
  var t = T[lang], h = '<h2>' + esc(pick(p.n)) + '</h2><div class="cat">' + esc(catName(p.c)) + '</div>';
  var m = p.m || {};
  var ph = (m.photos || []).slice(0, 4);
  if (!ph.length && m.website_preview && m.website_preview.image) ph = [{ url: m.website_preview.image, page: m.website_preview.url, source: 'website' }];
  if (ph.length) {
    h += '<div class="photos">' + ph.map(function (x) { return '<a href="' + esc(x.page || x.url) + '" target="_blank" rel="noopener"><img src="' + esc(x.url) + '" alt="" loading="lazy"></a>'; }).join('') + '</div>';
    var cr = ph.filter(function (x) { return x.source === 'wikimedia_commons'; }).map(function (x) { return (x.author || 'Wikimedia Commons') + (x.license ? ' · ' + x.license : ''); });
    if (cr.length) h += '<div class="credit">' + esc(cr.join(' | ')) + '</div>';
  }
  if (p.d) h += '<p>' + esc(pick(p.d)) + '</p>';
  var rows = [];
  if (p.h) rows.push(esc(p.h));
  if (p.ph) rows.push(esc(p.ph));
  if (rows.length) h += '<div class="rows">' + rows.join('<br>') + '</div>';
  var links = [];
  if (p.ph) links.push('<a href="tel:' + esc(p.ph.replace(/[^+0-9]/g, '')) + '">' + esc(t.call) + '</a>');
  if (p.w) links.push('<a href="' + esc(/^https?:/.test(p.w) ? p.w : 'https://' + p.w) + '" target="_blank" rel="noopener">' + esc(t.website) + '</a>');
  var so = m.social || {};
  ['facebook', 'instagram', 'tripadvisor', 'youtube', 'tiktok', 'whatsapp'].forEach(function (k) { if (so[k] && /^https?:/.test(so[k])) links.push('<a href="' + esc(so[k]) + '" target="_blank" rel="noopener">' + k.charAt(0).toUpperCase() + k.slice(1) + '</a>'); });
  if (links.length) h += '<div class="links">' + links.join('') + '</div>';
  h += '<div class="acts">' + ['ride', 'review', 'upload'].map(function (k) { return '<button disabled>' + esc(t[k]) + ' <small>' + esc(t.soon) + '</small></button>'; }).join('') + '</div>';
  document.getElementById('body').innerHTML = h;
  document.getElementById('sheet').style.display = 'block';
}
function chips() {
  var el = document.getElementById('chips'), counts = {};
  PLACES.forEach(function (p) { counts[p.c] = (counts[p.c] || 0) + 1; });
  var h = '<button data-c="all" class="' + (cat === 'all' ? 'on' : '') + '">' + esc(T[lang].all) + ' · ' + PLACES.length + '</button>';
  CATS.forEach(function (c) { if (!counts[c.code]) return; h += '<button data-c="' + c.code + '" class="' + (cat === c.code ? 'on' : '') + '"><span class="dot" style="background:' + (COLORS[c.code] || '#868E96') + '"></span>' + esc(pick(c.name)) + ' · ' + counts[c.code] + '</button>'; });
  el.innerHTML = h;
  Array.prototype.forEach.call(el.querySelectorAll('button'), function (b) { b.onclick = function () { cat = b.getAttribute('data-c'); chips(); draw(); }; });
}
function setLang(l) {
  lang = l;
  document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  document.getElementById('cityname').textContent = (l === 'ar' ? 'مضمونة · ' : 'Madmona · ') + T[l].city;
  document.getElementById('tagline').textContent = T[l].tagline;
  document.getElementById('soft').textContent = T[l].soft;
  document.getElementById('q').placeholder = T[l].search;
  document.getElementById('me').textContent = T[l].me;
  document.getElementById('sheet').style.display = 'none';
  chips(); draw();
}
var sel = document.getElementById('lang');
LANGS.forEach(function (x) { var o = document.createElement('option'); o.value = x[0]; o.textContent = x[1]; sel.appendChild(o); });
sel.onchange = function () { setLang(sel.value); };
document.getElementById('q').oninput = function (e) { q = e.target.value; draw(); };
document.getElementById('close').onclick = function () { document.getElementById('sheet').style.display = 'none'; };
var meMarker = null;
document.getElementById('me').onclick = function () {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(function (pos) {
    var ll = [pos.coords.latitude, pos.coords.longitude];
    if (meMarker) map.removeLayer(meMarker);
    meMarker = L.circleMarker(ll, { radius: 10, color: '#fff', weight: 3, fillColor: '#2B4521', fillOpacity: 1 }).addTo(map);
    map.setView(ll, 15);
  }, function () {}, { enableHighAccuracy: true, timeout: 15000 });
};
setLang('ar');
</script>
</body>
</html>
`
writeFileSync(`${DIR}/map.html`, page)
writeFileSync('E:/madmona-app/public/sharm-map.html', page.replace('../../public/madmona-logo.png', '/madmona-logo.png'))
console.log('map.html written | places', places.length, '| categories', cats.length, '| bytes', page.length)
