'use client'

// موقع السواق لايف، بطريقتين:
//  1) من الصفحة نفسها: طول ما هو «متاح» واللوحة مفتوحة بنبعت موقعه كل 15 ثانية، وبنخلّي الشاشة منوّرة عشان
//     المتصفح ما يوقفش الإرسال.
//  2) والشاشة مقفولة أو وهو فاتح خرايط جوجل: تطبيق تتبّع مجاني (OwnTracks) بيتربط بحسابه بضغطة وبيبعت في الخلفية.
import { useEffect, useRef, useState } from 'react'
import { sharmAuth as db } from '@/lib/sharmAuth'

const PLAY = 'https://play.google.com/store/apps/details?id=org.owntracks.android'
const IOS = 'https://apps.apple.com/app/owntracks/id692424691'

export default function DriverLocation({ id, on }: { id: string; on: boolean }) {
  const [state, setState] = useState<'idle' | 'ok' | 'denied' | 'unsupported'>('idle')
  const [appSeen, setAppSeen] = useState(false)
  const [link, setLink] = useState('')
  const [url, setUrl] = useState('')
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const sentAt = useRef(0)

  // (1) الموقع من الصفحة + الشاشة منوّرة
  useEffect(() => {
    if (!id || !on) { setState('idle'); return }
    if (!navigator.geolocation) { setState('unsupported'); return }
    const send = (p: GeolocationPosition) => {
      setState('ok')
      if (Date.now() - sentAt.current < 15000) return
      sentAt.current = Date.now()
      db.rpc('sharm_driver_ping', { p_driver: id, p_lat: p.coords.latitude, p_lng: p.coords.longitude }).then(() => {})
    }
    const w = navigator.geolocation.watchPosition(send, (e) => { if (e.code === e.PERMISSION_DENIED) setState('denied') }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 })
    // لو السواق واقف مكانه، نجدد موقعه كل دقيقة عشان يفضل ظاهر
    const keep = setInterval(() => navigator.geolocation.getCurrentPosition((p) => { sentAt.current = 0; send(p) }, () => {}, { maximumAge: 30000, timeout: 20000 }), 60000)

    let lock: any = null
    const hold = async () => { try { if (document.visibilityState === 'visible') lock = await (navigator as any).wakeLock?.request('screen') } catch {} }
    hold()
    document.addEventListener('visibilitychange', hold)
    return () => { navigator.geolocation.clearWatch(w); clearInterval(keep); document.removeEventListener('visibilitychange', hold); try { lock?.release() } catch {} }
  }, [id, on])

  // (2) هل تطبيق التتبّع متصل؟
  useEffect(() => {
    if (!id) return
    const check = () => db.rpc('sharm_driver_me').then(({ data }) => setAppSeen(!!((data as any)?.drivers || []).find((d: any) => d.id === id)?.app_seen))
    check()
    const t = setInterval(check, 30000)
    return () => clearInterval(t)
  }, [id])

  const prepare = async () => {
    setOpen((v) => !v)
    if (link) return
    const { data } = await db.rpc('sharm_driver_track_token', { p_driver: id })
    if (!data) return
    const endpoint = `${window.location.origin}/api/loc?k=${data}`
    // إعدادات OwnTracks: وضع HTTP، يبعت وهو بيتحرك كل 15 ثانية أو 20 متر
    const cfg = { _type: 'configuration', mode: 3, url: endpoint, monitoring: 2, locatorInterval: 15, locatorDisplacement: 20, deviceId: 'madmona', tid: 'md', auth: false, cmd: false }
    setUrl(endpoint)
    setLink(`owntracks:///config?inline=${encodeURIComponent(btoa(JSON.stringify(cfg)))}`)
  }
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true) } catch {} }

  return (
    <>
      {on && state === 'ok' && <p className="rounded-xl bg-[#E7EEE2] px-4 py-2 text-xs font-bold leading-5 text-[#2B4521]">موقعك ظاهر على الخريطة للزباين. الشاشة هتفضل منوّرة طول ما الصفحة دي مفتوحة.</p>}
      {on && (state === 'denied' || state === 'unsupported') && <p className="rounded-xl bg-[#FDE7D3] px-4 py-2 text-xs font-bold leading-5 text-[#7A3A05]">{state === 'denied' ? 'اسمح للموقع يعرف مكانك من إعدادات المتصفح، عشان تظهر على الخريطة والزبون يتابعك.' : 'المتصفح ده مش بيدعم تحديد الموقع.'}</p>}

      <div className="rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]">
        <button onClick={prepare} aria-expanded={open} className="flex w-full items-center justify-between gap-3 text-start">
          <span className="text-sm font-bold">تتبّع والشاشة مقفولة</span>
          <span className={`rounded-full px-3 text-xs font-bold leading-6 ${appSeen ? 'bg-[#E7EEE2] text-[#2B4521]' : 'bg-[#EEEDE6] text-[#3F4A43]'}`}>{appSeen ? 'التطبيق متصل' : 'مش متصل · اضبطه'}</span>
        </button>
        {open && (
          <div className="mt-3 flex flex-col gap-2.5 text-sm leading-6">
            <p className="text-xs text-[#55605A]">عشان تفضل ظاهر للزباين وإنت قافل الشاشة أو فاتح خرايط جوجل، نزّل تطبيق التتبّع المجاني OwnTracks واربطه بحسابك مرة واحدة. موقعك بيتسجل وإنت «متاح» بس.</p>
            <div className="flex gap-2">
              <a href={PLAY} target="_blank" rel="noopener" className="flex h-11 flex-1 items-center justify-center rounded-xl border border-[#2B4521] text-sm font-bold text-[#2B4521]">1. نزّله (أندرويد)</a>
              <a href={IOS} target="_blank" rel="noopener" className="flex h-11 flex-1 items-center justify-center rounded-xl border border-[#2B4521] text-sm font-bold text-[#2B4521]">1. نزّله (آيفون)</a>
            </div>
            {link
              ? <a href={link} className="flex h-12 items-center justify-center rounded-xl bg-[#FA8125] text-[15px] font-bold text-[#16201A]">2. اربط التطبيق بحسابي</a>
              : <div className="h-12 animate-pulse rounded-xl bg-[#F1F2EE]" />}
            <p className="text-xs text-[#55605A]">3. في التطبيق: اسمح بالموقع «طول الوقت»، واختار وضع التتبّع «Move». بعد دقيقة الحالة هنا هتبقى «التطبيق متصل».</p>
            {url && (
              <details className="text-xs text-[#55605A]">
                <summary className="cursor-pointer font-bold">لو زرار الربط ما فتحش التطبيق</summary>
                <p className="mt-1">من إعدادات التطبيق: Connection ← Mode: HTTP، وحط العنوان ده في URL:</p>
                <p dir="ltr" className="mt-1 break-all rounded-lg bg-[#F6F5F0] p-2 text-start">{url}</p>
                <button onClick={copy} className="mt-1 h-10 rounded-lg border border-[#C9CFC6] px-3 font-bold">{copied ? 'اتنسخ' : 'انسخ العنوان'}</button>
              </details>
            )}
          </div>
        )}
      </div>
    </>
  )
}
