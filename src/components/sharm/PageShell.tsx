'use client'

// هيكل صفحات الزبون الجانبية (الشير، تنزيل التطبيق): هيدر مضمونة باللغة، المحتوى، وشريط التنقل.
import Link from 'next/link'
import { Globe } from 'lucide-react'
import type { Boot } from '@/lib/sharm'
import BottomNav from './BottomNav'

export default function PageShell({ boot, lang, setLang, t, title, active, children }: {
  boot: Boot; lang: string; setLang: (l: string) => void; t: (k: string) => string; title: string; active: string; children: React.ReactNode
}) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-[#F6F5F0] text-[#16201A]">
      <header className="flex items-center gap-3 bg-[#2B4521] px-3 py-2.5 text-white">
        <Link href="/" aria-label={t('nav_home')}><img src="/madmona-logo.png" alt="" width={40} height={40} className="rounded-xl" /></Link>
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-bold">{title}</div>
          {boot.soft_opening && <span className="inline-block rounded-full bg-[#FA8125] px-2.5 text-[11px] font-bold leading-5 text-[#16201A]">{t('soft')}</span>}
        </div>
        <label className="flex h-10 items-center gap-1 rounded-xl bg-white px-2 text-[#16201A]">
          <Globe size={16} aria-hidden />
          <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)} className="max-w-[92px] bg-transparent text-sm font-semibold outline-none">
            {boot.languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </label>
      </header>
      <main className="flex flex-1 flex-col gap-3 p-4">{children}</main>
      <BottomNav t={t} active={active} />
    </div>
  )
}
