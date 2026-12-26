'use client'

// طلب تفعيل الإشعارات للزبون: بيظهر بعد ما يطلب أو يحجز، وفي الرئيسية لو عنده رقم محفوظ.
// الاشتراك مربوط برقم تليفونه، فأي تغيير في حالة طلبه (اتأكد، في الطريق، اتسلّم...) بيوصله والتطبيق مقفول.
import { useEffect, useState } from 'react'
import { Bell, BellRing } from 'lucide-react'
import { sharmDb } from '@/lib/sharm'
import { keyBytes } from './Alerts'

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ''

export default function NotifyMe({ t, lang, phone }: { t: (k: string) => string; lang: string; phone?: string }) {
  const [state, setState] = useState<'loading' | 'unsupported' | 'off' | 'on' | 'denied'>('loading')
  const [busy, setBusy] = useState(false)
  const [ph, setPh] = useState(phone || '')

  useEffect(() => {
    let p = phone || ''
    if (!p) { try { p = JSON.parse(localStorage.getItem('sharm_customer') || 'null')?.phone || '' } catch {} }
    setPh(p)
    if (!p) { setState('loading'); return }
    if (!VAPID || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { setState('unsupported'); return }
    if (Notification.permission === 'denied') { setState('denied'); return }
    navigator.serviceWorker.getRegistration('/sw.js').then(async (reg) => {
      const sub = reg ? await reg.pushManager.getSubscription() : null
      if (sub && Notification.permission === 'granted') { await save(sub, p); setState('on') } else setState('off')
    }).catch(() => setState('off'))
  }, [phone])

  const save = async (sub: PushSubscription, p: string) => {
    const j = sub.toJSON() as any
    await sharmDb.rpc('sharm_push_subscribe_customer', { p_phone: p, p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth, p_lang: lang })
  }
  const enable = async () => {
    setBusy(true)
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') { setState(perm === 'denied' ? 'denied' : 'off'); return }
      const reg = await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }))
      await save(sub, ph)
      setState('on')
    } catch { setState('off') } finally { setBusy(false) }
  }

  if (state === 'loading' || !ph) return null
  if (state === 'on') return <p data-notify="on" className="flex items-center gap-2 rounded-2xl bg-[#E2EEDB] px-4 py-2.5 text-xs font-bold leading-5 text-[#2B4521]"><Bell size={16} className="shrink-0" aria-hidden />{t('notify_on')}</p>
  if (state === 'denied') return <p data-notify="denied" className="rounded-2xl bg-[#FDE7D3] px-4 py-2.5 text-xs font-bold leading-5 text-[#7A3A05]">{t('notify_denied')}</p>
  if (state === 'unsupported') return <p data-notify="unsupported" className="rounded-2xl bg-[#EEEDE6] px-4 py-2.5 text-xs leading-5 text-[#3F4A43]">{t('notify_ios')}</p>
  return (
    <button data-notify="off" onClick={enable} disabled={busy} className="flex min-h-[56px] w-full items-center gap-3 rounded-2xl bg-[#FA8125] px-4 py-2 text-start text-sm font-bold leading-5 text-[#16201A] shadow-[0_4px_14px_rgba(250,129,37,.35)] disabled:opacity-60">
      <BellRing size={24} className="shrink-0" aria-hidden />{t('notify_enable')}
    </button>
  )
}
