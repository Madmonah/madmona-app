'use client'

// عدّاد الزيارات بتاعنا (من غير أي خدمة خارجية): كل صفحة بتتفتح بتتسجل مرة لكل موبايل في اليوم، مع اللغة والمصدر.
// الأدمن بيشوف الأرقام في لوحته. لوحة الأدمن نفسها والمتصفحات الآلية ما بتتحسبش.
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { sharmDb } from '@/lib/sharm'
import { deviceId } from './ref'

export default function Track() {
  const path = usePathname()
  useEffect(() => {
    if (!path || path.startsWith('/admin') || (navigator as any).webdriver) return
    let source = 'direct', lang = ''
    try {
      const sp = new URLSearchParams(window.location.search)
      const me = window.location.hostname.replace(/^www\./, '')
      const from = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''
      // المصدر بيتحدد مرة لكل زيارة ويفضل معاها وهو بيتنقل بين الصفحات
      source = sessionStorage.getItem('sharm_src') || sp.get('utm_source') || (sp.get('r') ? 'share-link' : '') || (from && from !== me ? from : '') || 'direct'
      sessionStorage.setItem('sharm_src', source)
      lang = localStorage.getItem('sharm_lang') || (navigator.language || '').slice(0, 2)
    } catch {}
    const device = deviceId()
    if (device) sharmDb.rpc('sharm_hit', { p_path: path, p_device: device, p_lang: lang, p_source: source }).then(() => {})
  }, [path])
  return null
}
