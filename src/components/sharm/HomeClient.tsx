'use client'

// الصفحة الرئيسية — الخدمات واللغات والنصوص وحالة «الافتتاح التجريبي» كلها من القاعدة.
import Link from 'next/link'
import { useState } from 'react'
import {
  Car, ShoppingCart, UtensilsCrossed, ShoppingBag, Pill, Ship, MapPin, BookOpen,
  Sun, Globe, Search, Home, Map as MapIcon, ListOrdered, User,
} from 'lucide-react'
import { pick, type Boot, type Weather } from '@/lib/sharm'
import { useLang } from './useLang'

const ICONS: Record<string, any> = { car: Car, cart: ShoppingCart, food: UtensilsCrossed, bag: ShoppingBag, pill: Pill, ship: Ship }
const TILE = 'flex h-[96px] flex-col items-center justify-center gap-1 rounded-2xl bg-[#F1F5EE] px-1 text-center text-[13px] font-semibold leading-5 text-[#16201A]'

export default function HomeClient({ boot, weather }: { boot: Boot; weather: Weather }) {
  const { lang, setLang, t } = useLang(boot)
  const [toast, setToast] = useState(false)
  const soon = () => { setToast(true); setTimeout(() => setToast(false), 1600) }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-white text-[#16201A]">
      <header className="bg-[#2B4521] px-4 pb-9 pt-4 text-white">
        <div className="flex items-center gap-3">
          <img src="/madmona-logo.png" alt="" width={44} height={44} className="rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="text-lg font-bold leading-6">{t('brand')} · {pick(boot.city?.name, lang)}</div>
            {boot.soft_opening && (
              <span className="mt-1 inline-block rounded-full bg-[#FA8125] px-3 py-0.5 text-xs font-bold text-[#16201A]">{t('soft')}</span>
            )}
          </div>
          <label className="flex h-11 items-center gap-1.5 rounded-xl bg-white px-2 text-[#16201A]">
            <Globe size={18} aria-hidden />
            <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)} className="bg-transparent text-sm font-semibold outline-none">
              {boot.languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </label>
        </div>
        <p className="mt-3 text-sm leading-6 text-[#DCE6D6]">{t('tagline')}</p>
        {(weather.air !== null || weather.sea !== null) && (
          <div className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold">
            <Sun size={18} aria-hidden />
            {weather.air !== null && <span>{t('air')} {weather.air}°</span>}
            {weather.sea !== null && <span>· {t('sea')} {weather.sea}°</span>}
          </div>
        )}
      </header>

      <main className="-mt-5 flex flex-1 flex-col gap-4 rounded-t-3xl bg-white px-4 pb-6 pt-5">
        <h1 className="text-[22px] font-bold">{t('h1')}</h1>

        <Link href="/map" className="flex h-12 items-center gap-2 rounded-2xl bg-[#F1F2EE] px-4 text-sm text-[#55605A]">
          <Search size={18} aria-hidden />{t('search')}
        </Link>

        <div className="grid grid-cols-3 gap-2.5">
          {boot.services.map((s) => {
            const Icon = ICONS[s.icon || ''] || ShoppingBag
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

        <button onClick={soon} className="flex items-center gap-3 rounded-2xl bg-[#2B4521] p-4 text-start text-white">
          <span className="flex-1">
            <span className="block text-[15px] font-bold">{t('promo_title')}</span>
            <span className="block text-xs leading-5 text-[#DCE6D6]">{t('promo_sub')}</span>
          </span>
          <span className="whitespace-nowrap rounded-xl bg-[#FA8125] px-4 py-3 text-[13px] font-bold text-[#16201A]">{t('soon')}</span>
        </button>

        <Link href="/map" className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-[#2B4521] text-sm font-bold text-[#2B4521]">
          <MapIcon size={18} aria-hidden />{t('open_map')}
        </Link>
      </main>

      <nav className="sticky bottom-0 grid grid-cols-4 border-t border-[#E4E7E2] bg-white">
        <Link href="/" className="flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-[#2B4521]"><Home size={22} aria-hidden />{t('nav_home')}</Link>
        <Link href="/map" className="flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#55605A]"><MapIcon size={22} aria-hidden />{t('nav_map')}</Link>
        <button onClick={soon} className="flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#55605A]"><ListOrdered size={22} aria-hidden />{t('nav_orders')}</button>
        <button onClick={soon} className="flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#55605A]"><User size={22} aria-hidden />{t('nav_account')}</button>
      </nav>

      {toast && (
        <div role="status" className="fixed inset-x-0 bottom-20 z-50 mx-auto w-fit rounded-full bg-[#16201A] px-5 py-2 text-sm font-bold text-white">
          {t('soon')}
        </div>
      )}
    </div>
  )
}
