'use client'

// تنبيهات لوحات مقدمي الخدمة (المحل، السواق، الإيجارات والعروض):
//  - جرس بيرن لما ييجي طلب جديد والصفحة مفتوحة، وبيفضل يرن كل كام ثانية لحد ما يدوس «تمام، شفته».
//  - إشعار على الموبايل (Web Push) عشان الطلب يوصل والصفحة مقفولة. لو مش متفعل بيظهر طلب واضح يفعّله.
import { useEffect, useRef, useState } from 'react'
import { Bell, BellRing } from 'lucide-react'
import { sharmAuth as db } from '@/lib/sharmAuth'

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ''
const RINGS = 8          // أقصى عدد رنات لكل طلب جديد
const EVERY = 5000       // بين كل رنة والتانية

export function keyBytes(b64: string) {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

let audio: any = null
/** جرس «دينج دونج» متولّد في المتصفح (من غير ملف صوت). بيشتغل بعد أول لمسة للصفحة بس، ده شرط المتصفحات. */
export function ringBell() {
  try {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext
    if (!AC) return false
    audio = audio || new AC()
    if (audio.state === 'suspended') audio.resume()
    const now = audio.currentTime
    ;[[0, 880], [0.55, 660]].forEach(([at, f]) => {
      ;[1, 2, 3].forEach((h) => {
        const o = audio.createOscillator(), g = audio.createGain()
        o.type = 'sine'; o.frequency.value = f * h; o.connect(g); g.connect(audio.destination)
        g.gain.setValueAtTime(0.0001, now + at)
        g.gain.exponentialRampToValueAtTime(0.5 / h, now + at + 0.02)
        g.gain.exponentialRampToValueAtTime(0.0001, now + at + 1.3)
        o.start(now + at); o.stop(now + at + 1.35)
      })
    })
    // الاهتزاز مسموح بعد أول لمسة للصفحة بس
    try { if ((navigator as any).userActivation?.hasBeenActive) navigator.vibrate?.([300, 120, 300, 120, 500]) } catch {}
    return audio.state === 'running'
  } catch { return false }
}

export default function Alerts({ id, count }: { id: string; count: number }) {
  const [state, setState] = useState<'loading' | 'unsupported' | 'off' | 'on' | 'denied'>('loading')
  const [busy, setBusy] = useState(false)
  const [ringing, setRinging] = useState(false)
  const [sound, setSound] = useState<boolean | null>(null)   // null: لسه ما جرّبش، false: المتصفح مانع الصوت
  const last = useRef<number | null>(null)
  const timer = useRef<any>(null)
  const title = useRef('')

  const stop = () => { clearInterval(timer.current); timer.current = null; setRinging(false); if (title.current) document.title = title.current }
  useEffect(() => {
    if (last.current !== null && count > last.current) {
      // طلب جديد: يرن فورًا وبعدين كل كام ثانية لحد ما يتشاف
      let n = 1
      setRinging(true); setSound(ringBell())
      title.current = title.current || document.title
      document.title = '🔔 طلب جديد — مضمونة'
      clearInterval(timer.current)
      timer.current = setInterval(() => { if (n++ >= RINGS) { clearInterval(timer.current); timer.current = null } else ringBell() }, EVERY)
    }
    if (count === 0 && ringing) stop()
    last.current = count
  }, [count])
  useEffect(() => () => clearInterval(timer.current), [])
  // أول لمسة للصفحة بتفتح الصوت عشان الجرس يشتغل من غير ما يدوس «جرّب الجرس»
  useEffect(() => {
    const unlock = () => { try { const AC = (window as any).AudioContext || (window as any).webkitAudioContext; audio = audio || (AC ? new AC() : null); audio?.resume?.() } catch {} }
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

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
  return (
    <div className="flex flex-col gap-2" data-alerts={state}>
      {ringing && (
        <div role="alert" className="flex items-center gap-3 rounded-2xl bg-[#FA8125] p-3 text-[#16201A] shadow-[0_4px_16px_rgba(250,129,37,.45)]">
          <BellRing size={28} className="shrink-0 animate-bounce" aria-hidden />
          <div className="min-w-0 flex-1 text-base font-bold">طلب جديد مستنيك</div>
          <button onClick={stop} className="h-11 rounded-xl bg-[#16201A] px-4 text-sm font-bold text-white">تمام، شفته</button>
        </div>
      )}
      <div className="rounded-2xl bg-white p-3.5 shadow-[0_1px_6px_rgba(22,32,26,.08)]">
        <div className="flex items-center gap-3">
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${state === 'on' ? 'bg-[#E2EEDB] text-[#2B4521]' : 'bg-[#FDE7D3] text-[#A84B06]'}`}><Bell size={22} aria-hidden /></span>
          <div className="min-w-0 flex-1 text-xs leading-5">
            {state === 'on' && <p className="font-bold text-[#2B4521]">إشعارات الطلبات شغالة على الموبايل ده.</p>}
            {state === 'off' && <p className="font-bold text-[#7A3A05]">الإشعارات مش متفعلة. من غيرها الطلب مش هيوصلك والصفحة مقفولة.</p>}
            {state === 'denied' && <p className="font-bold text-[#7A3A05]">الإشعارات مقفولة من إعدادات المتصفح. افتحها للموقع ده عشان الطلبات توصلك والصفحة مقفولة.</p>}
            {state === 'unsupported' && <p className="text-[#3F4A43]">الموبايل ده مش بيدعم الإشعارات من المتصفح. على الآيفون: ضيف الصفحة للشاشة الرئيسية وافتحها من هناك. لحد كده سيب الصفحة مفتوحة والجرس هيرن مع كل طلب.</p>}
            <p className="text-[#55605A]">والصفحة مفتوحة، الجرس بيرن مع كل طلب جديد لحد ما تشوفه.{sound === false ? ' الصوت مقفول دلوقتي: دوس «جرّب الجرس» مرة.' : ''}</p>
          </div>
        </div>
        <div className="mt-2.5 flex gap-2">
          {state === 'off' && <button onClick={enable} disabled={busy} className="h-12 flex-[2] rounded-xl bg-[#FA8125] px-2 text-[13px] font-bold text-[#16201A] disabled:opacity-60">{busy ? 'بنفعّل...' : 'فعّل إشعارات الطلبات على الموبايل'}</button>}
          <button onClick={() => setSound(ringBell())} className="h-12 flex-1 rounded-xl border border-[#2B4521] px-2 text-[13px] font-bold text-[#2B4521]">جرّب الجرس</button>
        </div>
      </div>
    </div>
  )
}
