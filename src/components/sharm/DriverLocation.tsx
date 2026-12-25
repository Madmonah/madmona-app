'use client'

// موقع السواق لايف: طول ما هو «متاح» ولوحته مفتوحة، بنبعت موقعه كل 15 ثانية تقريبًا.
// بيه السواق بيظهر على خريطة المدينة، والزبون بيتابعه أثناء المشوار. المتصفح بيوقف الإرسال لما الصفحة تتقفل.
import { useEffect, useRef, useState } from 'react'
import { sharmAuth as db } from '@/lib/sharmAuth'

export default function DriverLocation({ id, on }: { id: string; on: boolean }) {
  const [state, setState] = useState<'idle' | 'ok' | 'denied' | 'unsupported'>('idle')
  const sentAt = useRef(0)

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
    return () => { navigator.geolocation.clearWatch(w); clearInterval(keep) }
  }, [id, on])

  if (!on || state === 'idle') return null
  if (state === 'ok') return <p className="rounded-xl bg-[#E7EEE2] px-4 py-2 text-xs font-bold leading-5 text-[#2B4521]">موقعك ظاهر على الخريطة للزباين. سيب الصفحة دي مفتوحة وإنت شغال.</p>
  return <p className="rounded-xl bg-[#FDE7D3] px-4 py-2 text-xs font-bold leading-5 text-[#7A3A05]">{state === 'denied' ? 'اسمح للموقع يعرف مكانك من إعدادات المتصفح، عشان تظهر على الخريطة والزبون يتابعك.' : 'المتصفح ده مش بيدعم تحديد الموقع.'}</p>
}
