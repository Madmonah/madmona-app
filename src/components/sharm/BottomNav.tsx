'use client'

// شريط التنقل السفلي لصفحات الزبون. كل تاب بيفتح صفحة شغالة فعلاً. كمان بيحفظ كود الشير لو اللينك جاي بيه.
import Link from 'next/link'
import { useEffect } from 'react'
import { Home, Map as MapIcon, Gift, Download, User } from 'lucide-react'
import { captureRef } from './ref'

const TABS = [
  { href: '/', key: 'nav_home', Icon: Home },
  { href: '/map', key: 'nav_map', Icon: MapIcon },
  { href: '/share', key: 'share_cta', Icon: Gift },
  { href: '/install', key: 'install_tab', Icon: Download },
  { href: '/join', key: 'nav_account', Icon: User },
]

export default function BottomNav({ t, active }: { t: (k: string) => string; active: string }) {
  useEffect(() => { captureRef() }, [])
  return (
    <nav className="sticky bottom-0 z-[1100] grid grid-cols-5 border-t border-[#E4E7E2] bg-white pb-[env(safe-area-inset-bottom)]">
      {TABS.map(({ href, key, Icon }) => {
        const on = href === active
        return (
          <Link key={href} href={href} aria-current={on ? 'page' : undefined} className={`flex h-16 flex-col items-center justify-center gap-0.5 px-1 text-center text-[11px] leading-4 ${on ? 'font-bold text-[#2B4521]' : 'font-medium text-[#55605A]'}`}>
            <span className={`flex h-7 w-12 items-center justify-center rounded-full ${on ? 'bg-[#E7EEE2]' : ''}`}><Icon size={20} aria-hidden /></span>
            <span className="max-w-full truncate">{t(key)}</span>
          </Link>
        )
      })}
    </nav>
  )
}
