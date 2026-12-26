'use client'

// الصفحة الرئيسية: صورة من شرم فوق ومعاها البحث ← الخدمات ← الأماكن الأكتر زيارة ← الخريطة ← أسعار العملات ← شير واكسب.
// كل حاجة (الخدمات، اللغات، النصوص، التريند، الأماكن، شارة الافتتاح التجريبي) جاية من القاعدة.
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Car, ShoppingCart, UtensilsCrossed, ShoppingBag, Pill, Ship, MapPin, BookOpen,
  Sun, Globe, Search, Flame, Maximize2, QrCode, Camera, ChevronLeft, BedDouble, KeyRound,
} from 'lucide-react'
import { sharmDb, pick, type Boot, type Weather, type Place, type Trending } from '@/lib/sharm'
import { useLang } from './useLang'
import { COLORS, loadLeaflet } from './MapClient'
import SharmLogo from './SharmLogo'
import RatesCard from './RatesCard'
import BottomNav from './BottomNav'
import NotifyMe from './NotifyMe'

const ICONS: Record<string, any> = { car: Car, cart: ShoppingCart, food: UtensilsCrossed, bag: ShoppingBag, pill: Pill, ship: Ship, bed: BedDouble, key: KeyRound }
// لون لكل خدمة عشان العين تميّزها بسرعة
const TINT: Record<string, [string, string]> = {
  car: ['#FFE6CF', '#A84B06'], cart: ['#E2EEDB', '#2B4521'], bag: ['#DDF0EE', '#1B5E66'], pill: ['#FDE1E4', '#A61E2B'],
  food: ['#FFF0C7', '#7D5800'], ship: ['#DCEAF9', '#1B4A86'], pin: ['#E2EEDB', '#2B4521'], book: ['#ECE4F7', '#523783'], bed: ['#E4E6FA', '#3A3F9E'], key: ['#FBE4D8', '#9A3D0B'],
}
const TILE = 'flex flex-col items-center gap-1.5 rounded-2xl px-0.5 py-1 text-center transition-transform active:scale-[.95]'
const nameOf = (p: Trending) => String((p.n as any)?.en || (p.n as any)?.ar || '').toLowerCase()

export default function HomeClient({ boot, weather, trending }: { boot: Boot; weather: Weather; trending: Trending[] }) {
  const { lang, setLang, t } = useLang(boot)
  const [toast, setToast] = useState(false)
  const [find, setFind] = useState('')
  const soon = () => { setToast(true); setTimeout(() => setToast(false), 1600) }
  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)

  // كروت بصور حقيقية بس، ومن غير تكرار نفس المكان
  const cards = useMemo(() => trending.filter((p, i) => p.img && trending.findIndex((x) => nameOf(x) === nameOf(p)) === i), [trending])
  // صورة الهيدر: منظر من شرم (البحر أو الخليج أولًا)
  const hero = useMemo(() => cards.find((p) => /ras moh|naama|soho/.test(nameOf(p))) || cards[0] || null, [cards])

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

  const tile = (key: string, tint: string, Icon: any, label: string, href?: string, badge?: string) => {
    const [bg, fg] = TINT[tint] || TINT.cart
    const inner = (
      <>
        <span className="relative flex h-[60px] w-[60px] items-center justify-center rounded-[22px]" style={{ background: href ? bg : '#EDEEE9' }}>
          <Icon size={27} style={{ color: href ? fg : '#7B847E' }} aria-hidden />
          {badge && <span className="absolute -end-1.5 -top-1.5 rounded-full bg-[#FA8125] px-1.5 text-[10px] font-bold leading-[18px] text-[#16201A]">{badge}</span>}
        </span>
        <span className={`text-[12.5px] font-bold leading-[1.35] ${href ? 'text-[#16201A]' : 'text-[#6B746E]'}`}>{label}</span>
        {!href && <span className="-mt-1 text-[10px] font-semibold text-[#9A5A1E]">{t('soon')}</span>}
      </>
    )
    return href ? <Link key={key} href={href} className={TILE}>{inner}</Link> : <button key={key} onClick={soon} className={TILE}>{inner}</button>
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-[#F6F5F0] text-[#16201A]">
      <header className="relative overflow-hidden bg-[#2B4521] text-white">
        {hero && <img src={hero.img} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-b from-[#101A12]/80 via-[#1C2E17]/45 to-[#16241A]/90" />
        <div className="relative px-4 pb-14 pt-4">
          <div className="flex items-center gap-2.5">
            <img src="/madmona-logo.png" alt="" width={46} height={46} className="rounded-2xl shadow-[0_2px_8px_rgba(0,0,0,.3)]" />
            <div className="min-w-0 flex-1">
              <div className="text-lg font-bold leading-6">{t('brand')}</div>
              {boot.soft_opening && <span className="inline-block whitespace-nowrap rounded-full bg-[#FA8125] px-2.5 text-[11px] font-bold leading-5 text-[#16201A]">{t('soft')}</span>}
            </div>
            {(weather.air !== null || weather.sea !== null) && (
              <div className="flex h-11 items-center gap-1.5 rounded-2xl bg-white/20 px-2.5 text-xs font-semibold backdrop-blur-md">
                <Sun size={17} className="text-[#FFD08A]" aria-hidden />
                <span className="leading-4">{weather.air !== null && <span className="block">{t('air')} {weather.air}°</span>}{weather.sea !== null && <span className="block">{t('sea')} {weather.sea}°</span>}</span>
              </div>
            )}
            <label className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[#16201A]">
              <Globe size={20} aria-hidden />
              <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)} className="absolute inset-0 opacity-0">
                {boot.languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
              </select>
            </label>
          </div>
          <h1 className="mt-12 text-[32px] font-bold leading-[1.25] [text-shadow:0_2px_12px_rgba(0,0,0,.45)]">{t('h1')}</h1>
          <p className="mt-1.5 max-w-[34ch] text-[13.5px] leading-6 text-white/90 [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">{t('tagline')}</p>
          {hero && (
            <Link href={`/map?p=${hero.id}`} className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-full bg-black/35 px-3 text-[11.5px] font-semibold backdrop-blur-md">
              <Camera size={13} aria-hidden />{pick(hero.n, lang)}
            </Link>
          )}
        </div>
      </header>

      <div className="relative z-10 -mt-8 px-4">
        <form role="search" action="/map" onSubmit={(e) => { e.preventDefault(); window.location.href = find.trim() ? `/map?q=${encodeURIComponent(find.trim())}` : '/map' }}
          className="flex h-16 items-center gap-2 rounded-3xl bg-white pe-2 ps-4 shadow-[0_8px_26px_rgba(22,32,26,.18)]">
          <Search size={21} className="shrink-0 text-[#55605A]" aria-hidden />
          <input name="q" value={find} onChange={(e) => setFind(e.target.value)} placeholder={t('search')} aria-label={t('search')} enterKeyHint="search" autoComplete="off" className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
          <button type="submit" aria-label={t('search')} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FA8125] text-[#16201A]"><Search size={21} aria-hidden /></button>
        </form>
      </div>

      <main className="flex flex-1 flex-col gap-6 pb-6 pt-5">
        <div className="px-4 empty:hidden"><NotifyMe t={t} lang={lang} /></div>
        <section className="mx-4 grid grid-cols-4 gap-x-1 gap-y-3 rounded-3xl bg-white px-2 py-4 shadow-[0_2px_12px_rgba(22,32,26,.06)]">
          {[...boot.services].sort((a, b) => Number(!!b.config?.href) - Number(!!a.config?.href)).filter((s) => s.config?.href)
            .map((s) => tile(s.code, s.icon || 'cart', ICONS[s.icon || ''] || ShoppingBag, pick(s.name, lang), s.config!.href))}
          {tile('places', 'pin', MapPin, t('tile_places'), '/map', String(boot.place_count))}
          {boot.services.filter((s) => !s.config?.href).map((s) => tile(s.code, s.icon || 'cart', ICONS[s.icon || ''] || ShoppingBag, pick(s.name, lang)))}
          {tile('guide', 'book', BookOpen, t('tile_guide'), '/guide')}
        </section>

        {cards.length > 0 && (
          <section>
            <div className="flex items-center justify-between px-4 pb-2.5">
              <h2 className="flex items-center gap-1.5 text-[17px] font-bold"><Flame size={18} className="text-[#FA8125]" aria-hidden />{t('trending')}</h2>
              <Link href="/map" className="flex h-9 items-center gap-0.5 text-[13px] font-bold text-[#2B4521]">{t('nav_map')}<ChevronLeft size={16} className="ltr:rotate-180" aria-hidden /></Link>
            </div>
            <div className="flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
              {cards.map((p) => (
                <Link key={p.id} href={`/map?p=${p.id}`} className="relative h-[220px] w-[168px] shrink-0 snap-start overflow-hidden rounded-[26px] bg-[#16201A] shadow-[0_4px_14px_rgba(22,32,26,.18)]">
                  <img src={p.img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                  {p.free && <span className="absolute start-2.5 top-2.5 rounded-full bg-[#FA8125] px-2.5 text-[11px] font-bold leading-6 text-[#16201A]">{t('free')}</span>}
                  <span className="absolute inset-x-3 bottom-3 text-start">
                    <span className="block text-[15px] font-bold leading-5 text-white">{pick(p.n, lang)}</span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-white/80">{pick(boot.categories.find((c) => c.code === p.c)?.name, lang)}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="px-4">
          <div className="relative h-[230px] overflow-hidden rounded-[26px] bg-[#DDE5D8] shadow-[0_4px_18px_rgba(22,32,26,.16)]">
            <div ref={mapEl} className="absolute inset-0" />
            <div className="pointer-events-none absolute start-3 top-3 z-[1000]"><SharmLogo name={pick(boot.city?.name, lang)} /></div>
            <Link href="/map" className="absolute bottom-3 end-3 z-[1000] flex h-11 items-center gap-1.5 rounded-full bg-[#FA8125] px-4 text-[13px] font-bold text-[#16201A] shadow-[0_2px_10px_rgba(0,0,0,.25)]">
              <Maximize2 size={15} aria-hidden />{t('open_map')}
            </Link>
            <span className="absolute bottom-3 start-3 z-[1000] rounded-full bg-white/95 px-3 text-xs font-bold leading-7 text-[#2B4521]">{boot.place_count} {t('places')}</span>
          </div>
        </section>

        <div className="px-4"><RatesCard lang={lang} t={t} /></div>

        <section className="flex flex-col gap-3 px-4">
          <Link href="/share" className="relative flex items-center gap-3 overflow-hidden rounded-[26px] bg-[#2B4521] p-4 text-start text-white shadow-[0_4px_16px_rgba(43,69,33,.3)]">
            <span className="pointer-events-none absolute -end-8 -top-10 h-32 w-32 rounded-full bg-[#FA8125]/25" />
            <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-[#2B4521]"><QrCode size={30} aria-hidden /></span>
            <span className="relative min-w-0 flex-1 text-[16px] font-bold leading-6">{t('share_title')}</span>
            <span className="relative whitespace-nowrap rounded-2xl bg-[#FA8125] px-4 py-3 text-[13px] font-bold text-[#16201A]">{t('share_make')}</span>
          </Link>
          <Link href="/join" className="flex h-[52px] items-center justify-center rounded-2xl border border-[#C9CFC6] bg-white text-sm font-bold text-[#2B4521]">{t('join_cta')}</Link>
        </section>
      </main>

      <BottomNav t={t} active="/" />

      {toast && (
        <div role="status" className="fixed inset-x-0 bottom-20 z-[1200] mx-auto w-fit rounded-full bg-[#16201A] px-5 py-2 text-sm font-bold text-white">{t('soon')}</div>
      )}
    </div>
  )
}
