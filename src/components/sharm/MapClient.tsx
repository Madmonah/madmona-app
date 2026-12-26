'use client'

// خريطة المدينة — الخريطة مالية الشاشة، فوقها شريط بحث عايم وتصنيفات، وتحتها شريط التنقل.
// الأماكن بتتقري لايف من القاعدة (sharm_places)، والخريطة من OpenStreetMap.
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Globe, LocateFixed, X, Search, Phone, ExternalLink, Car } from 'lucide-react'
import { sharmDb, pick, type Boot, type Place, type I18n } from '@/lib/sharm'
import { useLang } from './useLang'
import RideSheet from './RideSheet'
import { useMoney } from './useMoney'
import { loadLeaflet } from './leaflet'
import { avatarPin } from './Avatar'
import BottomNav from './BottomNav'

export const COLORS: Record<string, string> = {
  sight: '#7A4E12', hotel: '#3D5A80', restaurant: '#9A3D0B', cafe: '#5B3F8C', supermarket: '#2B4521', shop: '#6B705C',
  pharmacy: '#1F6F78', fun: '#B5179E', beach: '#0077B6', diving: '#023E8A', exchange: '#4A4E69', telecom: '#C1121F',
  hospital: '#D00000', police: '#1B263B', fuel: '#6C584C', transport: '#495057', other: '#868E96',
}
const SOCIAL = ['facebook', 'instagram', 'tripadvisor', 'youtube', 'tiktok', 'whatsapp']

export { loadLeaflet }

// توحيد الكتابة للبحث: من غير تشكيل، والألف والهاء/التاء المربوطة والياء بأشكالهم يتعاملوا كحرف واحد
export const norm = (s: string) => String(s || '').toLowerCase().normalize('NFKD')
  .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىئ]/g, 'ي').replace(/ؤ/g, 'و')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export default function MapClient({ boot, usdRate, minUsd }: { boot: Boot; usdRate: number | null; minUsd: number }) {
  const { lang, setLang, t } = useLang(boot)
  const [places, setPlaces] = useState<Place[]>([])
  const [cat, setCat] = useState('all')   // all | free | كود تصنيف — اختيار واحد بس في المرة
  const [q, setQ] = useState('')
  const [list, setList] = useState(false)
  const [sel, setSel] = useState<Place | null>(null)
  const [rideFor, setRideFor] = useState<Place | null>(null)
  const [ready, setReady] = useState(false)
  const fx = useMoney(lang)
  const [amen, setAmen] = useState<Record<string, I18n>>({})
  useEffect(() => { sharmDb.rpc('sharm_amenities').then(({ data }) => setAmen((data as any) || {})) }, [])
  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const layerRef = useRef<any>(null)
  const meRef = useRef<any>(null)
  const carsRef = useRef<any>(null)
  const first = useRef(true)
  const [more, setMore] = useState<{ offers: any[]; stays: number } | null>(null)
  // الفندق المفتوح: عروض شركات السياحة عليه + الوحدات المعروضة للإيجار جواه
  useEffect(() => {
    setMore(null)
    if (sel?.c === 'hotel') sharmDb.rpc('sharm_place_offers', { p_place: sel.id }).then(({ data }) => setMore((data as any) || null))
  }, [sel?.id])

  useEffect(() => {
    const qp = new URLSearchParams(window.location.search).get('q')
    if (qp) { setQ(qp); setList(true) }
    // لينك مباشر لتصنيف: /map?c=pharmacy أو /map?c=free
    const cp = new URLSearchParams(window.location.search).get('c')
    if (cp && (cp === 'free' || boot.categories.some((c) => c.code === cp))) setCat(cp)
    sharmDb.rpc('sharm_places').then(({ data }) => setPlaces((data as Place[]) || []))
  }, [])

  useEffect(() => {
    let dead = false
    loadLeaflet().then((L) => {
      if (dead || !mapEl.current || mapRef.current) return
      const m = L.map(mapEl.current, { preferCanvas: true, zoomControl: false }).setView([boot.city?.lat ?? 27.915, boot.city?.lng ?? 34.33], 12)
      L.control.zoom({ position: 'bottomleft' }).addTo(m)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(m)
      layerRef.current = L.layerGroup().addTo(m)
      mapRef.current = m
      setReady(true)
    }).catch(() => {})
    return () => { dead = true }
  }, [boot])

  const open = (p: Place) => {
    setSel(p); setList(false)
    mapRef.current?.setView([p.lat, p.lng], Math.max(mapRef.current.getZoom(), 16))
    sharmDb.rpc('sharm_track_view', { p_place: p.id }).then(() => {})
  }

  // لينك مباشر لمكان: /map?p=<id>
  useEffect(() => {
    if (!ready || !places.length) return
    const id = new URLSearchParams(window.location.search).get('p')
    const p = id ? places.find((x) => x.id === id) : null
    if (p) open(p)
  }, [ready, places])

  // فهرس البحث: اسم المكان بكل اللغات + اسم تصنيفه بكل اللغات
  const index = useMemo(() => {
    const catText: Record<string, string> = {}
    boot.categories.forEach((c) => { catText[c.code] = norm(Object.values(c.name || {}).join(' ')) })
    return places.map((p) => ({ p, name: norm(Object.values(p.n || {}).join(' ')), cat: catText[p.c] || '' }))
  }, [places, boot])

  const shown = useMemo(() => {
    const words = norm(q).split(' ').filter(Boolean)
    if (words.length) {
      const hit = index.filter((x) => words.every((w) => x.name.includes(w) || x.cat.includes(w)))
      // اللي الكلمة في اسمه يطلع قبل اللي الكلمة في تصنيفه بس
      return hit.sort((a, b) => Number(words.every((w) => b.name.includes(w))) - Number(words.every((w) => a.name.includes(w)))).map((x) => x.p)
    }
    return places.filter((p) => cat === 'all' || (cat === 'free' ? p.free === true : p.c === cat))
  }, [places, index, cat, q])

  useEffect(() => {
    const L = (window as any).L
    if (!ready || !L || !layerRef.current) return
    layerRef.current.clearLayers()
    shown.forEach((p) => {
      L.circleMarker([p.lat, p.lng], { radius: p.d || p.m ? 8 : 6.5, color: '#fff', weight: 2, fillColor: COLORS[p.c] || '#868E96', fillOpacity: 1 })
        .addTo(layerRef.current).on('click', () => open(p))
    })
    // لما التصنيف أو البحث يتغير، الخريطة تروح للأماكن اللي ظهرت عشان مايبقاش فيه تاب «فاضي»
    if (first.current) { if (places.length) first.current = false; if (!q.trim()) return }
    if (!shown.length || !mapRef.current) return
    if (cat === 'all' && !q.trim()) { mapRef.current.setView([boot.city?.lat ?? 27.915, boot.city?.lng ?? 34.33], 12); return }
    mapRef.current.fitBounds(L.latLngBounds(shown.map((p) => [p.lat, p.lng])), { paddingTopLeft: [36, 150], paddingBottomRight: [36, 60], maxZoom: 16 })
  }, [shown, ready])

  // السواقين المتاحين دلوقتي على الخريطة (من غير أسامي)، بيتحدّثوا كل 20 ثانية
  useEffect(() => {
    const L = (window as any).L
    if (!ready || !L) return
    const draw = () => sharmDb.rpc('sharm_drivers_live').then(({ data }) => {
      if (!mapRef.current) return
      if (!carsRef.current) carsRef.current = L.layerGroup().addTo(mapRef.current)
      carsRef.current.clearLayers()
      ;((data as any[]) || []).forEach((d) => L.marker([d.lat, d.lng], { interactive: false, icon: L.divIcon({ className: '', html: avatarPin(null, null, '#FA8125', 30, '🚕'), iconSize: [30, 30], iconAnchor: [15, 15] }) }).addTo(carsRef.current))
    })
    draw()
    const id = setInterval(draw, 20000)
    return () => clearInterval(id)
  }, [ready])

  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    places.forEach((p) => { c[p.c] = (c[p.c] || 0) + 1 })
    return c
  }, [places])
  const freeCount = useMemo(() => places.filter((p) => p.free === true).length, [places])

  const locate = () => {
    const L = (window as any).L
    if (!navigator.geolocation || !L || !mapRef.current) return
    navigator.geolocation.getCurrentPosition((pos) => {
      const ll = [pos.coords.latitude, pos.coords.longitude]
      if (meRef.current) mapRef.current.removeLayer(meRef.current)
      let myName = ''
      try { myName = JSON.parse(localStorage.getItem('sharm_customer') || 'null')?.name || '' } catch {}
      meRef.current = L.marker(ll, { interactive: false, zIndexOffset: 1000, icon: L.divIcon({ className: '', html: avatarPin(myName, null, '#2B4521', 38, '🙂'), iconSize: [38, 38], iconAnchor: [19, 19] }) }).addTo(mapRef.current)
      mapRef.current.setView(ll, 15)
    }, () => {}, { enableHighAccuracy: true, timeout: 15000 })
  }

  const pickCat = (c: string) => { setCat(c); setQ(''); setList(false); setSel(null) }
  const catName = (code: string) => pick(boot.categories.find((c) => c.code === code)?.name, lang) || code
  const m = sel?.m || {}
  let photos: any[] = (m.photos || []).slice(0, 4)
  if (!photos.length && m.website_preview?.image) photos = [{ url: m.website_preview.image, page: m.website_preview.url, source: 'website' }]
  const credits = photos.filter((x) => x.source === 'wikimedia_commons').map((x) => (x.author || 'Wikimedia Commons') + (x.license ? ` · ${x.license}` : ''))
  const chip = (on: boolean) => `flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold shadow-[0_1px_5px_rgba(22,32,26,.22)] ${on ? 'bg-[#2B4521] text-white' : 'bg-white text-[#16201A]'}`
  const searching = q.trim().length > 0
  const ACT = 'flex h-11 items-center gap-1.5 rounded-xl bg-[#EEF3EA] px-3.5 text-[13px] font-bold text-[#2B4521]'

  return (
    <div className="mx-auto flex h-[100dvh] max-w-3xl flex-col bg-white text-[#16201A]">
      <div className="relative min-h-0 flex-1">
        <div ref={mapEl} className="absolute inset-0" />

        {/* شريط البحث والتصنيفات العايم */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex flex-col gap-2 pt-3">
          <div className="pointer-events-auto mx-3 flex items-center gap-2">
            <Link href="/" aria-label={t('nav_home')} className="shrink-0 overflow-hidden rounded-2xl shadow-[0_2px_8px_rgba(22,32,26,.25)]"><img src="/madmona-logo.png" alt="" width={48} height={48} className="h-12 w-12" /></Link>
            <form role="search" onSubmit={(e) => { e.preventDefault(); if (shown.length === 1) open(shown[0]); (document.activeElement as HTMLElement | null)?.blur() }}
              className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-2xl bg-white px-3.5 shadow-[0_2px_8px_rgba(22,32,26,.25)]">
              <Search size={18} className="shrink-0 text-[#55605A]" aria-hidden />
              <input value={q} onChange={(e) => { setQ(e.target.value); setCat('all'); setList(true); setSel(null) }} onFocus={() => setList(true)}
                placeholder={t('map_search')} aria-label={t('map_search')} enterKeyHint="search" autoComplete="off"
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
              {searching && <button type="button" onClick={() => { setQ(''); setList(false) }} aria-label="Clear" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F1F2EE]"><X size={16} aria-hidden /></button>}
            </form>
            <label className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white shadow-[0_2px_8px_rgba(22,32,26,.25)]">
              <Globe size={20} aria-hidden />
              <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)} className="absolute inset-0 opacity-0">
                {boot.languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
              </select>
            </label>
          </div>

          {searching && list ? (
            <div className="pointer-events-auto mx-3 max-h-[48dvh] overflow-y-auto rounded-2xl bg-white shadow-[0_6px_24px_rgba(0,0,0,.25)]">
              <div className="px-4 pt-2.5 text-xs font-semibold text-[#55605A]">{shown.length} {t('places')}</div>
              {shown.length === 0 && <p className="px-4 py-4 text-sm font-semibold">{t('no_results')}</p>}
              <ul className="divide-y divide-[#EEF0EC]">
                {shown.slice(0, 40).map((p) => (
                  <li key={p.id}>
                    <button onClick={() => open(p)} className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-start">
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: COLORS[p.c] || '#868E96' }} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold">{pick(p.n, lang)}</span>
                        <span className="block truncate text-xs text-[#55605A]">{catName(p.c)}</span>
                      </span>
                      {p.free === true && <span className="shrink-0 rounded-full bg-[#E7EEE2] px-2.5 text-[11px] font-bold leading-6 text-[#2B4521]">{t('free')}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="pointer-events-auto flex gap-2 overflow-x-auto px-3 pb-1.5 [scrollbar-width:none]">
              <button onClick={() => pickCat('all')} aria-pressed={cat === 'all' && !searching} className={chip(cat === 'all' && !searching)}>{t('all')} · {places.length}</button>
              <button onClick={() => pickCat('free')} aria-pressed={cat === 'free'} className={chip(cat === 'free')}>{t('free')} · {freeCount}</button>
              {boot.categories.filter((c) => counts[c.code]).map((c) => (
                <button key={c.code} onClick={() => pickCat(c.code)} aria-pressed={cat === c.code} data-cat={c.code} className={chip(cat === c.code)}>
                  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: cat === c.code ? '#fff' : COLORS[c.code] || '#868E96' }} />
                  {pick(c.name, lang)} · {counts[c.code]}
                </button>
              ))}
            </div>
          )}
        </div>

        {!sel && (
          <>
            <span data-shown={shown.length} className="pointer-events-none absolute bottom-3 left-1/2 z-[900] -translate-x-1/2 whitespace-nowrap rounded-full bg-white/95 px-3.5 text-xs font-bold leading-8 text-[#2B4521] shadow-[0_1px_5px_rgba(22,32,26,.22)]">{shown.length} {t('places')}</span>
            <button onClick={locate} aria-label={t('me')} className="absolute bottom-3 right-3 z-[900] flex h-12 items-center gap-1.5 rounded-full bg-[#2B4521] px-4 text-[13px] font-bold text-white shadow-[0_2px_10px_rgba(0,0,0,.3)]">
              <LocateFixed size={18} aria-hidden />{t('me')}
            </button>
          </>
        )}

        {sel && (
          <div className="absolute inset-x-0 bottom-0 z-[1000] mx-auto max-h-[64dvh] max-w-md overflow-y-auto rounded-t-3xl bg-white shadow-[0_-6px_24px_rgba(0,0,0,.22)]">
            {photos.length > 0 ? (
              <div className="flex snap-x gap-1 overflow-x-auto">
                {photos.map((x, i) => (
                  <a key={i} href={x.page || x.url} target="_blank" rel="noopener" className={`shrink-0 snap-start ${photos.length === 1 ? 'w-full' : 'w-[78%]'}`}>
                    <img src={x.url} alt="" loading="lazy" className="h-44 w-full object-cover" />
                  </a>
                ))}
              </div>
            ) : <div className="mx-auto mt-2.5 h-1.5 w-11 rounded-full bg-[#D8D9D2]" />}
            <button onClick={() => setSel(null)} aria-label="Close" className="absolute end-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-[0_1px_6px_rgba(0,0,0,.3)]"><X size={18} aria-hidden /></button>
            <div className="p-4">
              <h2 className="pe-11 text-xl font-bold leading-7">{pick(sel.n, lang)}</h2>
              <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-[#55605A]">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[sel.c] || '#868E96' }} />
                {catName(sel.c)}{sel.rc ? ` · ★ ${sel.r} (${sel.rc})` : ''}
              </div>
              {credits.length > 0 && <div className="mt-1 text-[11px] text-[#55605A]" dir="ltr">{credits.join(' | ')}</div>}
              {(sel.free === true || sel.pf != null) && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {sel.free === true && <span className="rounded-full bg-[#E7EEE2] px-3 text-xs font-bold leading-7 text-[#2B4521]">{t('free_entry')}</span>}
                  {sel.pf != null && <span className="rounded-full bg-[#FDE7D3] px-3 text-xs font-bold leading-7 text-[#7A3A05]">{t('price_from').replace('{n}', `${sel.pf} ${sel.pc === 'USD' ? '$' : sel.pc === 'EUR' ? '€' : t('egp')}`)}{fx.eq(sel.pf, sel.pc || 'EGP') ? ` · ${fx.eq(sel.pf, sel.pc || 'EGP')}` : ''}{sel.pn ? ` · ${pick(sel.pn, lang)}` : ''}</span>}
                </div>
              )}
              {sel.d && <p className="mt-2.5 text-sm leading-7">{pick(sel.d, lang)}</p>}
              {sel.am && sel.am.length > 0 && (
                <div className="mt-2.5">
                  {sel.am.some((a) => a.f === true) && (
                    <>
                      <div className="text-xs font-bold text-[#2B4521]">{t('free_for_guests')}</div>
                      <div className="mt-1 flex flex-wrap gap-1.5">{sel.am.filter((a) => a.f === true).map((a) => <span key={a.c} className="rounded-full bg-[#E7EEE2] px-3 text-xs font-semibold leading-6 text-[#2B4521]">{pick(amen[a.c], lang) || a.c}</span>)}</div>
                    </>
                  )}
                  {sel.am.some((a) => a.f !== true) && (
                    <>
                      <div className="mt-2 text-xs font-bold text-[#3F4A43]">{t('hotel_services')}</div>
                      <div className="mt-1 flex flex-wrap gap-1.5">{sel.am.filter((a) => a.f !== true).map((a) => <span key={a.c} className="rounded-full bg-[#EEEDE6] px-3 text-xs font-semibold leading-6 text-[#3F4A43]">{pick(amen[a.c], lang) || a.c}</span>)}</div>
                    </>
                  )}
                </div>
              )}
              {more && (more.offers.length > 0 || more.stays > 0) && (
                <div className="mt-3 flex flex-col gap-2">
                  {more.offers.length > 0 && <div className="text-xs font-bold text-[#2B4521]">{t('agency_offers')}</div>}
                  {more.offers.map((o) => (
                    <Link key={o.id} href={`/stays?offer=${o.id}`} data-offer={o.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#DDE3D8] px-3.5 py-2.5">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold">{pick(o.by?.name, lang)}</span>
                        <span className="block truncate text-xs text-[#55605A]" dir="ltr">{o.board}{o.room ? ` · ${o.room}` : ''}</span>
                      </span>
                      <span className="shrink-0 text-end">
                        <span className="block text-base font-bold text-[#2B4521]" dir="ltr">{o.final} {o.currency === 'USD' ? '$' : o.currency === 'EUR' ? '€' : t('egp')}</span>
                        <span className="block text-[11px] text-[#55605A]">{t('per_night')}{o.per === 'person' ? ` · ${t('per_person')}` : ''}{Number(o.discount) > 0 ? ` · ${Number(o.discount)}% ${t('discount')}` : ''}</span>
                      </span>
                    </Link>
                  ))}
                  {more.stays > 0 && <Link href={`/stays?place=${sel.id}`} className="flex h-12 items-center justify-center rounded-2xl bg-[#EEF3EA] text-sm font-bold text-[#2B4521]">{t('stays_here')} · {more.stays}</Link>}
                </div>
              )}
              {sel.h && <div className="mt-2.5 break-words text-[13px] leading-6 text-[#3F4A43]">{sel.h}</div>}
              <div className="mt-3 flex flex-wrap gap-2">
                {sel.ph && <a href={`tel:${sel.ph.replace(/[^+0-9]/g, '')}`} className={ACT}><Phone size={16} aria-hidden /><span dir="ltr">{sel.ph}</span></a>}
                {sel.w && <a href={/^https?:/.test(sel.w) ? sel.w : `https://${sel.w}`} target="_blank" rel="noopener" className={ACT}><ExternalLink size={16} aria-hidden />{t('website')}</a>}
                {SOCIAL.filter((k) => /^https?:/.test(m.social?.[k] || '')).map((k) => (
                  <a key={k} href={m.social[k]} target="_blank" rel="noopener" className={`${ACT} capitalize`}>{k}</a>
                ))}
              </div>
              <button onClick={() => { setRideFor(sel); setSel(null) }} className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#FA8125] px-3 text-center text-[15px] font-bold text-[#16201A]">
                <Car size={20} aria-hidden />{t('ride')} · {t('from_fee').replace('{n}', String(minUsd))}{fx.eq(minUsd, 'USD') ? ` (${fx.eq(minUsd, 'USD')})` : ''}
              </button>
            </div>
          </div>
        )}
      </div>
      <BottomNav t={t} active="/map" />
      {rideFor && <RideSheet boot={boot} lang={lang} t={t} place={rideFor} usdRate={usdRate} minUsd={minUsd} onClose={() => setRideFor(null)} />}
    </div>
  )
}
