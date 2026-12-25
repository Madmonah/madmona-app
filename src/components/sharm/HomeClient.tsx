'use client'

// الصفحة الرئيسية: سلايدر الأماكن الأكتر زيارة → الخريطة بلوجو شرم → «عايز إيه في شرم؟» والخدمات.
// كل حاجة (الخدمات، اللغات، النصوص، التريند، الأماكن، شارة الافتتاح التجريبي) جاية من القاعدة.
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import {
  Car, ShoppingCart, UtensilsCrossed, ShoppingBag, Pill, Ship, MapPin, BookOpen,
  Sun, Globe, Search, Flame, Maximize2, QrCode,
} from 'lucide-react'
import { sharmDb, pick, type Boot, type Weather, type Place, type Trending } from '@/lib/sharm'
import { useLang } from './useLang'
import { COLORS, loadLeaflet } from './MapClient'
import SharmLogo from './SharmLogo'
import RatesCard from './RatesCard'
import BottomNav from './BottomNav'

const ICONS: Record<string, any> = { car: Car, cart: ShoppingCart, food: UtensilsCrossed, bag: ShoppingBag, pill: Pill, ship: Ship }
const TILE = 'relative flex h-[112px] flex-col items-center justify-center gap-1.5 rounded-3xl bg-white px-1 text-center text-[13px] font-bold leading-5 shadow-[0_2px_10px_rgba(22,32,26,.07)] transition-transform active:scale-[.97]'
const BUBBLE = 'flex h-12 w-12 items-center justify-center rounded-2xl'

export default function HomeClient({ boot, weather, trending }: { boot: Boot; weather: Weather; trending: Trending[] }) {
  const { lang, setLang, t } = useLang(boot)
  const [toast, setToast] = useState(false)
  const [find, setFind] = useState('')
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

      {trending.filter((p, i) => p.img && trending.findIndex((q) => String((q.n as any)?.en || (q.n as any)?.ar).toLowerCase() === String((p.n as any)?.en || (p.n as any)?.ar).toLowerCase()) === i).length > 0 && (
        <section className="bg-[#2B4521] pb-5">
          <h2 className="flex items-center gap-1.5 px-4 pb-2 text-sm font-bold text-white"><Flame size={16} className="text-[#FFB36B]" aria-hidden />{t('trending')}</h2>
          <div className="flex snap-x gap-2.5 overflow-x-auto px-4 pb-1">
            {trending.filter((p, i) => p.img && trending.findIndex((q) => String((q.n as any)?.en || (q.n as any)?.ar).toLowerCase() === String((p.n as any)?.en || (p.n as any)?.ar).toLowerCase()) === i).map((p) => (
              <Link key={p.id} href={`/map?p=${p.id}`} className="relative h-[168px] w-[212px] shrink-0 snap-start overflow-hidden rounded-3xl bg-[#16201A]">
                <img src={p.img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/5 to-transparent" />
                {p.free && <span className="absolute start-2.5 top-2.5 rounded-full bg-[#FA8125] px-2.5 text-[11px] font-bold leading-6 text-[#16201A]">{t('free')}</span>}
                <span className="absolute inset-x-3 bottom-2.5 text-start">
                  <span className="block truncate text-[15px] font-bold text-white">{pick(p.n, lang)}</span>
                  <span className="block truncate text-xs text-white/85">{pick(boot.categories.find((c) => c.code === p.c)?.name, lang)}</span>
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

        <form role="search" action="/map" onSubmit={(e) => { e.preventDefault(); window.location.href = find.trim() ? `/map?q=${encodeURIComponent(find.trim())}` : '/map' }}
          className="flex h-14 items-center gap-2 rounded-2xl bg-white pe-1.5 ps-4 shadow-[0_2px_10px_rgba(22,32,26,.10)]">
          <Search size={20} className="shrink-0 text-[#55605A]" aria-hidden />
          <input name="q" value={find} onChange={(e) => setFind(e.target.value)} placeholder={t('search')} aria-label={t('search')} enterKeyHint="search" autoComplete="off" className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
          <button type="submit" aria-label={t('search')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FA8125] text-[#16201A]"><Search size={20} aria-hidden /></button>
        </form>

        <div className="grid grid-cols-3 gap-2.5">
          {[...boot.services].sort((a, b) => Number(!!b.config?.href) - Number(!!a.config?.href)).map((s) => {
            const Icon = ICONS[s.icon || ''] || ShoppingBag
            // الخدمة اللي ليها لينك في القاعدة بتتفتح، والباقي «قريبًا»
            if (s.config?.href) return (
              <Link key={s.code} href={s.config.href} className={TILE}>
                <span className={BUBBLE + ' bg-[#E7EEE2]'}><Icon size={24} className="text-[#2B4521]" aria-hidden /></span>
                <span>{pick(s.name, lang)}</span>
              </Link>
            )
            return (
              <button key={s.code} onClick={soon} className={TILE + ' text-[#6B746E]'}>
                <span className={BUBBLE + ' bg-[#F1F2EE]'}><Icon size={24} className="text-[#6B746E]" aria-hidden /></span>
                <span>{pick(s.name, lang)}</span>
                <span className="absolute end-2 top-2 rounded-full bg-[#FDE7D3] px-2 text-[10px] font-bold leading-5 text-[#7A3A05]">{t('soon')}</span>
              </button>
            )
          })}
          <Link href="/map" className={TILE}>
            <span className={BUBBLE + ' bg-[#E7EEE2]'}><MapPin size={24} className="text-[#2B4521]" aria-hidden /></span>
            <span>{t('tile_places')}</span>
            <span className="absolute end-2 top-2 rounded-full bg-[#E7EEE2] px-2 text-[10px] font-bold leading-5 text-[#2B4521]">{boot.place_count}</span>
          </Link>
          <button onClick={soon} className={TILE + ' text-[#6B746E]'}>
            <span className={BUBBLE + ' bg-[#F1F2EE]'}><BookOpen size={24} className="text-[#6B746E]" aria-hidden /></span>
            <span>{t('tile_guide')}</span>
            <span className="absolute end-2 top-2 rounded-full bg-[#FDE7D3] px-2 text-[10px] font-bold leading-5 text-[#7A3A05]">{t('soon')}</span>
          </button>
        </div>

        <RatesCard lang={lang} t={t} />

        <Link href="/share" className="flex items-center gap-3 rounded-3xl bg-[#2B4521] p-4 text-start text-white">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15"><QrCode size={26} aria-hidden /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold">{t('share_title')}</span>
            <span className="block text-xs leading-5 text-[#DCE6D6]">{t('share_cta')}</span>
          </span>
          <span className="whitespace-nowrap rounded-xl bg-[#FA8125] px-4 py-3 text-[13px] font-bold text-[#16201A]">{t('share_make')}</span>
        </Link>
        <Link href="/join" className="flex h-12 items-center justify-center rounded-2xl border border-[#C9CFC6] bg-white text-sm font-bold text-[#2B4521]">{t('join_cta')}</Link>
      </main>

      <BottomNav t={t} active="/" />

      {toast && (
        <div role="status" className="fixed inset-x-0 bottom-20 z-[1200] mx-auto w-fit rounded-full bg-[#16201A] px-5 py-2 text-sm font-bold text-white">{t('soon')}</div>
      )}
    </div>
  )
}
