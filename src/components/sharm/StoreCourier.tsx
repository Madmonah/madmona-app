'use client'

// المكان بيوصّل بنفسه: طول ما فيه طلب «في الطريق»، الموبايل المفتوح عليه لوحة المحل بيبعت موقعه كل 15 ثانية،
// والزبون يشوف اللي بيوصّل على خريطة طلبه. من غير أي تطبيق خارجي: لازم اللوحة تفضل مفتوحة مع اللي بيوصّل.
import { useEffect, useRef, useState } from 'react'
import { sharmAuth as db } from '@/lib/sharmAuth'

export default function StoreCourier({ id, on }: { id: string; on: boolean }) {
  const [state, setState] = useState<'idle' | 'ok' | 'denied' | 'unsupported'>('idle')
  const sentAt = useRef(0)

  useEffect(() => {
    if (!id || !on) { setState('idle'); return }
    if (!navigator.geolocation) { setState('unsupported'); return }
    sentAt.current = 0
    const got = (p: GeolocationPosition) => {
      setState('ok')
      if (Date.now() - sentAt.current < 15000) return
      sentAt.current = Date.now()
      db.rpc('sharm_store_ping', { p_provider: id, p_lat: p.coords.latitude, p_lng: p.coords.longitude }).then(() => {})
    }
    const bad = (e: GeolocationPositionError) => { if (e.code === e.PERMISSION_DENIED) setState('denied') }
    navigator.geolocation.getCurrentPosition(got, bad, { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 })
    const w = navigator.geolocation.watchPosition(got, bad, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 })
    const keep = setInterval(() => navigator.geolocation.getCurrentPosition((p) => { sentAt.current = 0; got(p) }, () => {}, { maximumAge: 30000, timeout: 20000 }), 60000)
    let lock: any = null
    const hold = async () => { try { if (document.visibilityState === 'visible') lock = await (navigator as any).wakeLock?.request('screen') } catch {} }
    hold(); document.addEventListener('visibilitychange', hold)
    return () => { navigator.geolocation.clearWatch(w); clearInterval(keep); document.removeEventListener('visibilitychange', hold); try { lock?.release() } catch {} }
  }, [id, on])

  if (!on) return null
  if (state === 'denied' || state === 'unsupported') return <p data-courier="off" className="rounded-xl bg-[#FDE7D3] px-4 py-2 text-xs font-bold leading-5 text-[#7A3A05]">عندك طلب في الطريق والزبون مش شايف اللي بيوصّل. {state === 'denied' ? 'اسمح للموقع يعرف مكانك من إعدادات المتصفح.' : 'المتصفح ده مش بيدعم تحديد الموقع.'}</p>
  if (state === 'idle') return <p data-courier="waiting" className="rounded-xl bg-[#FDE7D3] px-4 py-2 text-xs font-bold leading-5 text-[#7A3A05]">عندك طلب في الطريق. وافق على طلب تحديد الموقع وشغّل الـGPS عشان الزبون يتابع التوصيل.</p>
  return <p data-courier="on" className="rounded-xl bg-[#E7EEE2] px-4 py-2 text-xs font-bold leading-5 text-[#2B4521]">الزبون شايف مكان الموبايل ده على خريطة طلبه. خلّي الصفحة دي مفتوحة مع اللي بيوصّل لحد ما الطلب يتسلّم.</p>
}
