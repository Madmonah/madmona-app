'use client'

// خريطة المدينة — الأماكن بتتقري لايف من القاعدة (sharm_places)، والخريطة من OpenStreetMap.
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Globe, LocateFixed, X } from 'lucide-react'
import { sharmDb, pick, type Boot, type Place, type I18n } from '@/lib/sharm'
import { useLang } from './useLang'
import RideSheet from './RideSheet'
import { useMoney } from './useMoney'
import { loadLeaflet } from './leaflet'
import { avatarPin } from './Avatar'
import { captureRef } from './ref'

export const COLORS: Record<string, string> = {
  sight: '#7A4E12', hotel: '#3D5A80', restaurant: '#9A3D0B', cafe: '#5B3F8C', supermarket: '#2B4521', shop: '#6B705C',
  pharmacy: '#1F6F78', fun: '#B5179E', beach: '#0077B6', diving: '#023E8A', exchange: '#4A4E69', telecom: '#C1121F',
  hospital: '#D00000', police: '#1B263B', fuel: '#6C584C', transport: '#495057', other: '#868E96',
}
const SOCIAL = ['facebook', 'instagram', 'tripadvisor', 'youtube', 'tiktok', 'whatsapp']

export { loadLeaflet }

export default function MapClient({ boot, usdRate, minUsd }: { boot: Boot; usdRate: number | null; minUsd: number }) {
  const { lang, setLang, t } = useLang(boot)
  const [places, setPlaces] = useState<Place[]>([])
  const [cat, setCat] = useState('all')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<Place | null>(null)
  const [rideFor, setRideFor] = useState<Place | null>(null)
  const [ready, setReady] = useState(false)
  const fx = useMoney(lang)
  const [onlyFree, setOnlyFree] = useState(false)
  const [amen, setAmen] = useState<Record<string, I18n>>({})
  useEffect(() => { sharmDb.rpc('sharm_amenities').then(({ data }) => setAmen((data as any) || {})) }, [])
  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const layerRef = useRef<any>(null)
  const meRef = useRef<any>(null)
  const carsRef = useRef<any>(null)

  useEffect(() => {
    captureRef()
    sharmDb.rpc('sharm_places').then(({ data }) => setPlaces((data as Place[]) || []))
  }, [])

  useEffect(() => {
    let dead = false
    loadLeaflet().then((L) => {
      if (dead || !mapEl.current || mapRef.current) return
      const m = L.map(mapEl.current, { preferCanvas: true }).setView([boot.city?.lat ?? 27.915, boot.city?.lng ?? 34.33], 12)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(m)
      layerRef.current = L.layerGroup().addTo(m)
      mapRef.current = m
      setReady(true)
    }).catch(() => {})
    return () => { dead = true }
  }, [boot])

  const open = (p: Place) => {
    setSel(p)
    sharmDb.rpc('sharm_track_view', { p_place: p.id }).then(() => {})
  }

  // لينك مباشر لمكان: /map?p=<id>
  useEffect(() => {
    if (!ready || !places.length) return
    const id = new URLSearchParams(window.location.search).get('p')
    const p = id ? places.find((x) => x.id === id) : null
    if (p) { open(p); mapRef.current?.setView([p.lat, p.lng], 16) }
  }, [ready, places])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return places.filter((p) => (cat === 'all' || p.c === cat) && (!onlyFree || p.free === true) && (!needle || Object.values(p.n || {}).join(' ').toLowerCase().includes(needle)))
  }, [places, cat, q, onlyFree])

  useEffect(() => {
    const L = (window as any).L
    if (!ready || !L || !layerRef.current) return
    layerRef.current.clearLayers()
    shown.forEach((p) => {
      L.circleMarker([p.lat, p.lng], { radius: p.d || p.m ? 8 : 6, color: '#fff', weight: 1.5, fillColor: COLORS[p.c] || '#868E96', fillOpacity: 0.95 })
        .addTo(layerRef.current).on('click', () => open(p))
    })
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

  const catName = (code: string) => pick(boot.categories.find((c) => c.code === code)?.name, lang) || code
  const m = sel?.m || {}
  let photos: any[] = (m.photos || []).slice(0, 4)
  if (!photos.length && m.website_preview?.image) photos = [{ url: m.website_preview.image, page: m.website_preview.url, source: 'website' }]
  const credits = photos.filter((x) => x.source === 'wikimedia_commons').map((x) => (x.author || 'Wikimedia Commons') + (x.license ? ` · ${x.license}` : ''))
  const chip = (on: boolean) => `flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold ${on ? 'border-[#2B4521] bg-[#2B4521] text-white' : 'border-[#C9CFC6] bg-white text-[#16201A]'}`

  return (
    <div className="relative mx-auto flex h-[100dvh] max-w-3xl flex-col bg-white text-[#16201A]">
      <header className="flex items-center gap-3 bg-[#2B4521] px-3 py-2.5 text-white">
        <Link href="/" aria-label={t('nav_home')}><img src="/madmona-logo.png" alt="" width={40} height={40} className="rounded-xl" /></Link>
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-bold">{t('brand')} · {pick(boot.city?.name, lang)}</div>
          {boot.soft_opening && <span className="inline-block rounded-full bg-[#FA8125] px-2.5 text-[11px] font-bold leading-5 text-[#16201A]">{t('soft')}</span>}
        </div>
        <label className="flex h-10 items-center gap-1 rounded-xl bg-white px-2 text-[#16201A]">
          <Globe size={16} aria-hidden />
          <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)} className="bg-transparent text-sm font-semibold outline-none">
            {boot.languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </label>
      </header>

      <div className="flex flex-col gap-2 border-b border-[#E4E7E2] bg-white px-3 py-2">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('map_search')} aria-label={t('map_search')}
          className="h-11 w-full rounded-xl border border-[#C9CFC6] px-3.5 text-[15px] outline-none" />
        <div className="flex gap-2 overflow-x-auto pb-0.5">
          <button onClick={() => setCat('all')} className={chip(cat === 'all')}>{t('all')} · {places.length}</button>
          <button onClick={() => setOnlyFree((v) => !v)} aria-pressed={onlyFree} className={chip(onlyFree)}>{t('free')} · {places.filter((p) => p.free === true).length}</button>
          {boot.categories.filter((c) => counts[c.code]).map((c) => (
            <button key={c.code} onClick={() => setCat(c.code)} className={chip(cat === c.code)}>
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLORS[c.code] || '#868E96' }} />
              {pick(c.name, lang)} · {counts[c.code]}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#55605A]">{shown.length} {t('places')}</span>
          <button onClick={locate} className="flex h-10 items-center gap-1.5 rounded-full bg-[#2B4521] px-4 text-[13px] font-bold text-white">
            <LocateFixed size={16} aria-hidden />{t('me')}
          </button>
        </div>
      </div>

      <div ref={mapEl} className="min-h-0 flex-1" />

      {sel && (
        <div className="absolute inset-x-3 bottom-3 z-[1000] mx-auto max-h-[62dvh] max-w-md overflow-y-auto rounded-2xl bg-white p-3.5 shadow-[0_6px_24px_rgba(0,0,0,.25)]">
          <button onClick={() => setSel(null)} aria-label="Close" className="absolute end-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#F1F2EE]"><X size={18} aria-hidden /></button>
          <h2 className="pe-11 text-lg font-bold">{pick(sel.n, lang)}</h2>
          <div className="text-xs text-[#55605A]">{catName(sel.c)}{sel.rc ? ` · ★ ${sel.r} (${sel.rc})` : ''}</div>
          {(sel.free === true || sel.pf != null) && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {sel.free === true && <span className="rounded-full bg-[#E7EEE2] px-3 text-xs font-bold leading-6 text-[#2B4521]">{t('free_entry')}</span>}
              {sel.pf != null && <span className="rounded-full bg-[#FDE7D3] px-3 text-xs font-bold leading-6 text-[#7A3A05]">{t('price_from').replace('{n}', `${sel.pf} ${sel.pc === 'USD' ? '$' : sel.pc === 'EUR' ? '€' : t('egp')}`)}{fx.eq(sel.pf, sel.pc || 'EGP') ? ` · ${fx.eq(sel.pf, sel.pc || 'EGP')}` : ''}{sel.pn ? ` · ${pick(sel.pn, lang)}` : ''}</span>}
            </div>
          )}
          {photos.length > 0 && (
            <div className="mt-2.5 flex gap-2 overflow-x-auto">
              {photos.map((x, i) => (
                <a key={i} href={x.page || x.url} target="_blank" rel="noopener" className="shrink-0">
                  <img src={x.url} alt="" loading="lazy" className="h-[120px] rounded-xl" />
                </a>
              ))}
            </div>
          )}
          {credits.length > 0 && <div className="mt-1 text-[11px] text-[#55605A]">{credits.join(' | ')}</div>}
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
          {(sel.h || sel.ph) && <div className="mt-2.5 break-words text-[13px] leading-6 text-[#3F4A43]">{sel.h && <div>{sel.h}</div>}{sel.ph && <div dir="ltr" className="text-start">{sel.ph}</div>}</div>}
          <div className="mt-2.5 flex flex-wrap gap-2">
            {sel.ph && <a href={`tel:${sel.ph.replace(/[^+0-9]/g, '')}`} className="flex h-10 items-center rounded-xl bg-[#F1F5EE] px-3.5 text-[13px] font-bold text-[#2B4521]">{t('call')}</a>}
            {sel.w && <a href={/^https?:/.test(sel.w) ? sel.w : `https://${sel.w}`} target="_blank" rel="noopener" className="flex h-10 items-center rounded-xl bg-[#F1F5EE] px-3.5 text-[13px] font-bold text-[#2B4521]">{t('website')}</a>}
            {SOCIAL.filter((k) => /^https?:/.test(m.social?.[k] || '')).map((k) => (
              <a key={k} href={m.social[k]} target="_blank" rel="noopener" className="flex h-10 items-center rounded-xl bg-[#F1F5EE] px-3.5 text-[13px] font-bold capitalize text-[#2B4521]">{k}</a>
            ))}
          </div>
          <div className="mt-3 grid gap-2">
            <button onClick={() => { setRideFor(sel); setSel(null) }} className="flex h-[50px] items-center justify-center gap-2 rounded-xl bg-[#FA8125] px-2 text-center text-sm font-bold text-[#16201A]">
              {t('ride')} · {t('from_fee').replace('{n}', String(minUsd))}{fx.eq(minUsd, 'USD') ? ` (${fx.eq(minUsd, 'USD')})` : ''}
            </button>
            {['review', 'upload'].map((k) => (
              <button key={k} disabled className="flex h-[46px] items-center justify-center gap-2 rounded-xl bg-[#EEEDE6] text-sm font-bold text-[#3F4A43]">
                {t(k)} <span className="rounded-full bg-[#FA8125] px-2 text-[11px] text-[#16201A]">{t('soon')}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {rideFor && <RideSheet boot={boot} lang={lang} t={t} place={rideFor} usdRate={usdRate} minUsd={minUsd} onClose={() => setRideFor(null)} />}
    </div>
  )
}
