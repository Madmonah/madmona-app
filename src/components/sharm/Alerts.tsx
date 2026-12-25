'use client'

// تنبيهات لوحة المحل والسواق:
//  - صوت واهتزاز لما عدد الطلبات الجديدة يزيد والصفحة مفتوحة.
//  - زرار يفعّل إشعارات الموبايل (Web Push) عشان الطلب يوصل والصفحة مقفولة.
import { useEffect, useRef, useState } from 'react'
import { sharmAuth as db } from '@/lib/sharmAuth'

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ''

function keyBytes(b64: string) {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}
function beep() {
  if (!(navigator as any).userActivation?.hasBeenActive) return
  try {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext
    const ctx = new AC()
    ;[0, 0.25].forEach((at) => {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination)
      g.gain.setValueAtTime(0.25, ctx.currentTime + at); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + 0.2)
      o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 0.2)
    })
    setTimeout(() => ctx.close(), 900)
  } catch {}
  try { navigator.vibrate?.([200, 100, 200]) } catch {}
}

export default function Alerts({ id, count }: { id: string; count: number }) {
  const [state, setState] = useState<'loading' | 'unsupported' | 'off' | 'on' | 'denied'>('loading')
  const [busy, setBusy] = useState(false)
  const last = useRef<number | null>(null)

  useEffect(() => {
    if (last.current !== null && count > last.current) beep()
    last.current = count
  }, [count])

  const save = async (sub: PushSubscription) => {
    const j = sub.toJSON() as any
    await db.rpc('sharm_push_subscribe', { p_provider: id, p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth })
  }

  useEffect(() => {
    if (!id) return
    if (!VAPID || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { setState('unsupported'); return }
    if (Notification.permission === 'denied') { setState('denied'); return }
    navigator.serviceWorker.getRegistration('/sw.js').then(async (reg) => {
      const sub = reg ? await reg.pushManager.getSubscription() : null
      if (sub && Notification.permission === 'granted') { await save(sub); setState('on') } else setState('off')
    }).catch(() => setState('off'))
  }, [id])

  const enable = async () => {
    setBusy(true)
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') { setState(perm === 'denied' ? 'denied' : 'off'); return }
      const reg = await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }))
      await save(sub)
      setState('on')
    } catch { setState('off') } finally { setBusy(false) }
  }

  if (state === 'loading') return null
  if (state === 'on') return <p className="rounded-xl bg-[#E7EEE2] px-4 py-2 text-xs font-bold text-[#2B4521]">إشعارات الطلبات شغالة على الموبايل ده.</p>
  if (state === 'denied') return <p className="rounded-xl bg-[#FDE7D3] px-4 py-2 text-xs font-bold leading-5 text-[#7A3A05]">الإشعارات مقفولة من إعدادات المتصفح. افتحها للموقع ده عشان الطلبات توصلك والصفحة مقفولة.</p>
  if (state === 'unsupported') return <p className="rounded-xl bg-[#EEEDE6] px-4 py-2 text-xs leading-5 text-[#3F4A43]">الموبايل ده مش بيدعم الإشعارات من المتصفح. على الآيفون: ضيف الصفحة للشاشة الرئيسية وافتحها من هناك. لحد كده سيب الصفحة مفتوحة وهتسمع صوت مع كل طلب.</p>
  return (
    <button onClick={enable} disabled={busy} className="flex h-12 items-center justify-center rounded-2xl bg-[#FA8125] text-sm font-bold text-[#16201A] disabled:opacity-60">
      {busy ? 'بنفعّل...' : 'فعّل إشعارات الطلبات على الموبايل'}
    </button>
  )
}
