'use client'

// موقع السواق من لوحته، من غير أي تطبيق خارجي:
//  - بنقرا مكانه طول ما اللوحة مفتوحة ونعرضه له على خريطتنا (onPos).
//  - وهو «متاح» بنبعته كل 15 ثانية عشان يظهر للزباين ويتتبّعوه، وبنخلّي الشاشة منوّرة عشان المتصفح ما يوقفش الإرسال.
import { useEffect, useRef, useState } from 'react'
import { sharmAuth as db } from '@/lib/sharmAuth'

export default function DriverLocation({ id, on, job, onPos }: { id: string; on: boolean; job?: boolean; onPos?: (p: { lat: number; lng: number }) => void }) {
  const [state, setState] = useState<'idle' | 'ok' | 'denied' | 'unsupported'>('idle')
  const [awake, setAwake] = useState(false)
  const sentAt = useRef(0)
  const onRef = useRef(on)
  onRef.current = on

  useEffect(() => {
    if (!id) return
    if (!navigator.geolocation) { setState('unsupported'); return }
    const got = (p: GeolocationPosition) => {
      setState('ok')
      onPos?.({ lat: p.coords.latitude, lng: p.coords.longitude })
      if (!onRef.current || Date.now() - sentAt.current < 15000) return
      sentAt.current = Date.now()
      db.rpc('sharm_driver_ping', { p_driver: id, p_lat: p.coords.latitude, p_lng: p.coords.longitude }).then(() => {})
    }
    const w = navigator.geolocation.watchPosition(got, (e) => { if (e.code === e.PERMISSION_DENIED) setState('denied') }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 })
    // لو السواق واقف مكانه، نجدد موقعه كل دقيقة عشان يفضل ظاهر
    const keep = setInterval(() => navigator.geolocation.getCurrentPosition((p) => { sentAt.current = 0; got(p) }, () => {}, { maximumAge: 30000, timeout: 20000 }), 60000)
    return () => { navigator.geolocation.clearWatch(w); clearInterval(keep) }
  }, [id])

  // أول ما يبقى «متاح» نبعت مكانه فورًا، ونخلّي الشاشة منوّرة
  useEffect(() => {
    if (!on) { setAwake(false); return }
    sentAt.current = 0
    // ما نستناش لحد ما يتحرك: نبعت مكانه دلوقتي
    if (id) navigator.geolocation?.getCurrentPosition((p) => {
      sentAt.current = Date.now(); setState('ok')
      onPos?.({ lat: p.coords.latitude, lng: p.coords.longitude })
      db.rpc('sharm_driver_ping', { p_driver: id, p_lat: p.coords.latitude, p_lng: p.coords.longitude }).then(() => {})
    }, () => {}, { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 })
    let lock: any = null
    const hold = async () => {
      try { if (document.visibilityState === 'visible') { lock = await (navigator as any).wakeLock?.request('screen'); setAwake(!!lock) } } catch { setAwake(false) }
    }
    hold()
    document.addEventListener('visibilitychange', hold)
    return () => { document.removeEventListener('visibilitychange', hold); try { lock?.release() } catch {} }
  }, [on, id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (state === 'denied' || state === 'unsupported') return <p className="rounded-xl bg-[#FDE7D3] px-4 py-2 text-xs font-bold leading-5 text-[#7A3A05]">{state === 'denied' ? 'اسمح للموقع يعرف مكانك من إعدادات المتصفح، عشان تظهر على الخريطة والزبون يتابعك.' : 'المتصفح ده مش بيدعم تحديد الموقع.'}</p>
  // معاه شغل والموقع لسه ما وصلش: الزبون مش شايفه على الخريطة
  if (job && state === 'idle') return <p data-loc="waiting" className="rounded-xl bg-[#FDE7D3] px-4 py-2 text-xs font-bold leading-5 text-[#7A3A05]">الزبون لسه مش شايفك على الخريطة. وافق على طلب تحديد الموقع اللي ظهرلك، وشغّل الـGPS.</p>
  if (!on || state !== 'ok') return null
  return <p className="rounded-xl bg-[#E7EEE2] px-4 py-2 text-xs font-bold leading-5 text-[#2B4521]">موقعك ظاهر على الخريطة للزباين. {awake ? 'الشاشة هتفضل منوّرة، وخط سيرك على الخريطة هنا، فمش محتاج تخرج من الصفحة.' : 'سيب الصفحة دي مفتوحة وإنت شغال.'}</p>
}
