'use client'

// شريط التنقل السفلي لصفحات الزبون. كل تاب بيفتح صفحة شغالة فعلاً. كمان بيحفظ كود الشير لو اللينك جاي بيه.
// لو الزبون عنده طلب أو مشوار شغال، بيظهر فوق الشريط سطر بحالته وزرار «تابع»، وعلى تاب «طلباتي» عدد الشغال.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Home, Map as MapIcon, Gift, Download, User, ClipboardList, ShoppingBag, CarFront, CalendarDays } from 'lucide-react'
import { captureRef } from './ref'
import { loadActivity, activeOf, myList, statusText, type MyKind } from './my'

const TABS = [
  { href: '/', key: 'nav_home', Icon: Home },
  { href: '/orders', key: 'nav_orders', Icon: ClipboardList },
  { href: '/map', key: 'nav_map', Icon: MapIcon },
  { href: '/share', key: 'share_cta', Icon: Gift },
  { href: '/install', key: 'install_tab', Icon: Download },
  { href: '/join', key: 'nav_account', Icon: User },
]
const KIND_ICON: Record<MyKind, any> = { order: ShoppingBag, ride: CarFront, rental: CalendarDays }

export default function BottomNav({ t, active }: { t: (k: string) => string; active: string }) {
  const [live, setLive] = useState<{ k: MyKind; row: any }[]>([])
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    captureRef()
    // التطبيق متثبّت خلاص: تاب التنزيل مالوش لازمة
    try { setInstalled(window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true) } catch {}
    let dead = false
    const tick = async () => {
      if (document.visibilityState !== 'visible' || !myList().length) return
      const a = await loadActivity()
      if (!dead && a) setLive(activeOf(a))
    }
    tick()
    const iv = setInterval(tick, 12000)
    window.addEventListener('sharm-my', tick)
    document.addEventListener('visibilitychange', tick)
    return () => { dead = true; clearInterval(iv); window.removeEventListener('sharm-my', tick); document.removeEventListener('visibilitychange', tick) }
  }, [])

  const tabs = TABS.filter((x) => !(installed && x.href === '/install'))
  const top = live[0]
  const TopIcon = top ? KIND_ICON[top.k] : null
  return (
    <nav className="sticky bottom-0 z-[1100] border-t border-[#E4E7E2] bg-white pb-[env(safe-area-inset-bottom)]">
      {top && TopIcon && active !== '/orders' && (
        <Link href="/orders" data-live-strip className="flex min-h-[48px] items-center gap-2.5 bg-[#2B4521] px-3.5 py-2 text-white">
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15">
            <TopIcon size={17} aria-hidden />
            <span className="absolute -end-0.5 -top-0.5 h-2.5 w-2.5 animate-pulse rounded-full bg-[#FA8125]" aria-hidden />
          </span>
          <span className="min-w-0 flex-1 truncate text-[13px] font-bold leading-5">{statusText(top.k, top.row, t)}{live.length > 1 ? ` · +${live.length - 1}` : ''}</span>
          <span className="shrink-0 rounded-full bg-[#FA8125] px-3.5 text-[13px] font-bold leading-8 text-[#16201A]">{t('track_follow')}</span>
        </Link>
      )}
      <div className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map(({ href, key, Icon }) => {
          const on = href === active
          return (
            <Link key={href} href={href} data-tab aria-current={on ? 'page' : undefined} className={`flex h-16 flex-col items-center justify-center gap-0.5 px-0.5 text-center text-[11px] leading-4 ${on ? 'font-bold text-[#2B4521]' : 'font-medium text-[#55605A]'}`}>
              <span className={`relative flex h-7 w-11 items-center justify-center rounded-full ${on ? 'bg-[#E7EEE2]' : ''}`}>
                <Icon size={20} aria-hidden />
                {href === '/orders' && live.length > 0 && <span data-live-count className="absolute -top-1 end-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#FA8125] px-1 text-[10px] font-bold text-[#16201A]">{live.length}</span>}
              </span>
              <span className="max-w-full truncate">{t(key)}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
