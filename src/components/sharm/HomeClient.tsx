'use client'

// الصفحة الرئيسية: سلايدر الأماكن الأكتر زيارة → الخريطة بلوجو شرم → «عايز إيه في شرم؟» والخدمات.
// كل حاجة (الخدمات، اللغات، النصوص، التريند، الأماكن، شارة الافتتاح التجريبي) جاية من القاعدة.
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import {
  Car, ShoppingCart, UtensilsCrossed, ShoppingBag, Pill, Ship, MapPin, BookOpen,
  Sun, Globe, Search, Home, Map as MapIcon, ListOrdered, User, Flame, Maximize2,
} from 'lucide-react'
import { sharmDb, pick, type Boot, type Weather, type Place, type Trending } from '@/lib/sharm'
import { useLang } from './useLang'
import { COLORS, loadLeaflet } from './MapClient'
import SharmLogo from './SharmLogo'
import RatesCard from './RatesCard'

const ICONS: Record<string, any> = { car: Car, cart: ShoppingCart, food: UtensilsCrossed, bag: ShoppingBag, pill: Pill, ship: Ship }
const TILE = 'flex h-[96px] flex-col items-center justify-center gap-1 rounded-2xl bg-white px-1 text-center text-[13px] font-semibold leading-5 text-[#16201A] shadow-[0_1px_6px_rgba(22,32,26,.08)] active:scale-[.98]'

export default function HomeClient({ boot, weather, trending }: { boot: Boot; weather: Weather; trending: Trending[] }) {
  const { lang, setLang, t } = useLang(boot)
  const [toast, setToast] = useState(false)
  const soon = () => { setToast(true); setTimeout(() => setToast(false), 1600) }
  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)

  useEffect(() => {
    let dead = false
    Promise.all([loadLeaflet(), sharmDb.rpc('sharm_places')]).then(([L, res]) => {
      if (dead || !mapEl.current || mapRef.current) return
      const m = L.map(mapEl.current, { preferCanvas: true, zoomControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile, attributionControl: true })
        .setView([boot.city?.lat ?? 27.915, boot.city?.lng ?? 34.33], 12)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(m)
      ;((res.data as Place[]) || []).forEach((p) => {
        L.circleMarker([p.lat, p.lng], { radius: 5, color: '#fff', weight: 1, fillColor: COLORS[p.c] || '#868E96', fillOpacity: 0.95 })
          .addTo(m).on('click', () => { window.location.href = `/map?p=${p.id}` })
      })
      mapRef.current = m
    }).catch(() => {})
    return () => { dead = true }
  }, [boot])

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-[#F6F5F0] text-[#16201A]">
      <header className="bg-[#2B4521] px-4 pb-4 pt-4 text-white">
        <div className="flex items-center gap-3">
          <img src="/madmona-logo.png" alt="" width={44} height={44} className="rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="text-lg font-bold leading-6">{t('brand')}</div>
            {boot.soft_opening && <span className="inline-block rounded-full bg-[#FA8125] px-3 text-xs font-bold leading-5 text-[#16201A]">{t('soft')}</span>}
          </div>
          {(weather.air !== null || weather.sea !== null) && (
            <div className="flex h-11 items-center gap-1.5 rounded-xl bg-white/15 px-2.5 text-xs font-semibold">
              <Sun size={16} aria-hidden />
              <span className="leading-4">{weather.air !== null && <span className="block">{t('air')} {weather.air}°</span>}{weather.sea !== null && <span className="block">{t('sea')} {weather.sea}°</span>}</span>
            </div>
          )}
          <label className="flex h-11 items-center gap-1 rounded-xl bg-white px-2 text-[#16201A]">
            <Globe size={16} aria-hidden />
            <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)} className="max-w-[92px] bg-transparent text-sm font-semibold outline-none">
              {boot.languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </label>
        </div>
        <p className="mt-3 text-[13px] leading-6 text-[#DCE6D6]">{t('tagline')}</p>
      </header>

      {trending.length > 0 && (
        <section className="bg-[#2B4521] pb-5">
          <h2 className="flex items-center gap-1.5 px-4 pb-2 text-sm font-bold text-white"><Flame size={16} className="text-[#FFB36B]" aria-hidden />{t('trending')}</h2>
          <div className="flex snap-x gap-2.5 overflow-x-auto px-4 pb-1">
            {trending.map((p) => (
              <Link key={p.id} href={`/map?p=${p.id}`} className="relative h-[124px] w-[164px] shrink-0 snap-start overflow-hidden rounded-2xl"
                style={{ background: p.img ? '#16201A' : `linear-gradient(135deg, ${COLORS[p.c] || '#55605A'}, #16201A)` }}>
                {p.img && <img src={p.img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
                <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                <span className="absolute inset-x-2.5 bottom-2 text-start">
                  <span className="block truncate text-[13px] font-bold text-white">{pick(p.n, lang)}</span>
                  <span className="block truncate text-[11px] text-white/85">{pick(boot.categories.find((c) => c.code === p.c)?.name, lang)}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="relative -mt-3 px-4">
        <div className="relative h-[300px] overflow-hidden rounded-3xl bg-[#DDE5D8] shadow-[0_4px_18px_rgba(22,32,26,.18)]">
          <div ref={mapEl} className="absolute inset-0" />
          <div className="pointer-events-none absolute start-3 top-3 z-[1000]"><SharmLogo name={pick(boot.city?.name, lang)} /></div>
          <Link href="/map" className="absolute bottom-3 end-3 z-[1000] flex h-11 items-center gap-1.5 rounded-full bg-[#FA8125] px-4 text-[13px] font-bold text-[#16201A] shadow-[0_2px_10px_rgba(0,0,0,.25)]">
            <Maximize2 size={15} aria-hidden />{t('open_map')}
          </Link>
          <span className="absolute bottom-3 start-3 z-[1000] rounded-full bg-white/95 px-3 text-xs font-bold leading-7 text-[#2B4521]">{boot.place_count} {t('places')}</span>
        </div>
      </section>

      <main className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-5">
        <h1 className="text-[24px] font-bold">{t('h1')}</h1>

        <Link href="/map" className="flex h-12 items-center gap-2 rounded-2xl bg-white px-4 text-sm text-[#55605A] shadow-[0_1px_6px_rgba(22,32,26,.08)]">
          <Search size={18} aria-hidden />{t('search')}
        </Link>

        <div className="grid grid-cols-3 gap-2.5">
          {boot.services.map((s) => {
            const Icon = ICONS[s.icon || ''] || ShoppingBag
            // الخدمة اللي ليها لينك في القاعدة بتتفتح، والباقي «قريبًا»
            if (s.config?.href) return (
              <Link key={s.code} href={s.config.href} className={TILE}>
                <Icon size={26} className="text-[#2B4521]" aria-hidden />
                <span>{pick(s.name, lang)}</span>
              </Link>
            )
            return (
              <button key={s.code} onClick={soon} className={TILE}>
                <Icon size={26} className="text-[#2B4521]" aria-hidden />
                <span>{pick(s.name, lang)}</span>
                <span className="text-[10px] font-bold text-[#7A3A05]">{t('soon')}</span>
              </button>
            )
          })}
          <Link href="/map" className={TILE}>
            <MapPin size={26} className="text-[#2B4521]" aria-hidden />
            <span>{t('tile_places')}</span>
            <span className="text-[10px] font-bold text-[#2B4521]">{boot.place_count} {t('places')}</span>
          </Link>
          <button onClick={soon} className={TILE}>
            <BookOpen size={26} className="text-[#2B4521]" aria-hidden />
            <span>{t('tile_guide')}</span>
            <span className="text-[10px] font-bold text-[#7A3A05]">{t('soon')}</span>
          </button>
        </div>

        <RatesCard lang={lang} t={t} />

        <button onClick={soon} className="flex items-center gap-3 rounded-2xl bg-[#2B4521] p-4 text-start text-white">
          <span className="flex-1">
            <span className="block text-[15px] font-bold">{t('promo_title')}</span>
            <span className="block text-xs leading-5 text-[#DCE6D6]">{t('promo_sub')}</span>
          </span>
          <span className="whitespace-nowrap rounded-xl bg-[#FA8125] px-4 py-3 text-[13px] font-bold text-[#16201A]">{t('soon')}</span>
        </button>
        <Link href="/join" className="flex h-12 items-center justify-center rounded-2xl border border-[#C9CFC6] bg-white text-sm font-bold text-[#2B4521]">{t('join_cta')}</Link>
      </main>

      <nav className="sticky bottom-0 z-[1100] grid grid-cols-4 border-t border-[#E4E7E2] bg-white">
        <Link href="/" className="flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-[#2B4521]"><Home size={22} aria-hidden />{t('nav_home')}</Link>
        <Link href="/map" className="flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#55605A]"><MapIcon size={22} aria-hidden />{t('nav_map')}</Link>
        <button onClick={soon} className="flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#55605A]"><ListOrdered size={22} aria-hidden />{t('nav_orders')}</button>
        <button onClick={soon} className="flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#55605A]"><User size={22} aria-hidden />{t('nav_account')}</button>
      </nav>

      {toast && (
        <div role="status" className="fixed inset-x-0 bottom-20 z-[1200] mx-auto w-fit rounded-full bg-[#16201A] px-5 py-2 text-sm font-bold text-white">{t('soon')}</div>
      )}
    </div>
  )
}
