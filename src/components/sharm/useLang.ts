'use client'

// لغة الواجهة: اللغات والنصوص جاية من القاعدة. أول زيارة بناخد لغة المتصفح لو موجودة عندنا.
import { useEffect, useState } from 'react'
import type { Boot } from '@/lib/sharm'

const KEY = 'sharm_lang'

export function useLang(boot: Boot) {
  const [lang, setLangState] = useState('ar')

  useEffect(() => {
    const codes = boot.languages.map((l) => l.code)
    try {
      const saved = localStorage.getItem(KEY)
      if (saved && codes.includes(saved)) { setLangState(saved); return }
    } catch {}
    const browser = (navigator.language || '').slice(0, 2).toLowerCase()
    if (codes.includes(browser)) setLangState(browser)
  }, [boot])

  useEffect(() => {
    const l = boot.languages.find((x) => x.code === lang)
    document.documentElement.lang = lang
    document.documentElement.dir = l?.dir || 'ltr'
  }, [lang, boot])

  const setLang = (l: string) => {
    setLangState(l)
    try { localStorage.setItem(KEY, l) } catch {}
  }
  const t = (k: string) => boot.strings?.[lang]?.[k] ?? boot.strings?.en?.[k] ?? boot.strings?.ar?.[k] ?? k

  return { lang, setLang, t }
}
