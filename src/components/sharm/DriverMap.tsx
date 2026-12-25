'use client'

// خريطة السواق جوه لوحته، على خريطتنا (OpenStreetMap) من غير أي تطبيق خارجي:
// مكانه بأفاتاره، كل الطلبات المفتوحة في المدينة بسعرها، وخط السير لشغله الحالي بالمسافة والوقت.
import { useEffect, useRef, useState } from 'react'
import { LocateFixed } from 'lucide-react'
import { pick } from '@/lib/sharm'
import { loadLeaflet } from './leaflet'
import { avatarPin } from './Avatar'
import { getRoute, hasPoint, type LatLng, type Route } from './route'

const sym = (c: string) => (c === 'USD' ? '$' : 'ج')
const label = (x: any) => pick(typeof x?.name === 'string' ? { default: x.name } : x?.name, 'ar') || x?.hotel || ''
const far = (a: LatLng, b: LatLng) => Math.hypot(a.lat - b.lat, a.lng - b.lng) > 0.0008 // حوالي 80 متر

export default function DriverMap({ me, name, avatar, open, mine }: { me: LatLng | null; name?: string; avatar?: string | null; open: any[]; mine: any[] }) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<any>(null)
  const meMarker = useRef<any>(null)
  const jobs = useRef<any>(null)
  const path = useRef<any>(null)
  const routedFrom = useRef<LatLng | null>(null)
  const routedKey = useRef('')
  const centred = useRef(false)
  const [ready, setReady] = useState(false)
  const [route, setRoute] = useState<Route | null>(null)

  // الشغل الحالي والهدف: رايح للاستلام، أو للتسليم، أو راجع للمحل
  const job = mine[0]
  const target: any = !job ? null : job.status === 'started' ? job.dropoff : job.pickup
  const targetText = !job ? '' : job.status === 'started' ? `التسليم: ${label(job.dropoff)}` : job.status === 'returning' ? `راجع للمحل: ${label(job.pickup)}` : `الاستلام: ${label(job.pickup)}`

  useEffect(() => {
    let dead = false
    loadLeaflet().then((L) => {
      if (dead || !el.current || map.current) return
      map.current = L.map(el.current, { zoomControl: false }).setView([27.915, 34.33], 12)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map.current)
      jobs.current = L.layerGroup().addTo(map.current)
      setReady(true)
    }).catch(() => {})
    return () => { dead = true; try { map.current?.remove() } catch {}; map.current = null }
  }, [])

  // أنا
  useEffect(() => {
    const L = (window as any).L
    if (!ready || !L || !me) return
    if (meMarker.current) meMarker.current.setLatLng([me.lat, me.lng])
    else meMarker.current = L.marker([me.lat, me.lng], { interactive: false, zIndexOffset: 1000, icon: L.divIcon({ className: '', html: avatarPin(name, avatar), iconSize: [40, 40], iconAnchor: [20, 20] }) }).addTo(map.current)
    if (!centred.current) { centred.current = true; map.current.setView([me.lat, me.lng], 14) }
  }, [ready, me?.lat, me?.lng])
  useEffect(() => {
    const L = (window as any).L
    if (meMarker.current && L) meMarker.current.setIcon(L.divIcon({ className: '', html: avatarPin(name, avatar), iconSize: [40, 40], iconAnchor: [20, 20] }))
  }, [name, avatar])

  // الطلبات المفتوحة + نقط شغلي الحالي
  useEffect(() => {
    const L = (window as any).L
    if (!ready || !L) return
    jobs.current.clearLayers()
    open.forEach((r) => {
      if (!hasPoint(r.pickup)) return
      const html = `<div style="transform:translate(-50%,-100%);white-space:nowrap;background:#FA8125;color:#16201A;font:700 12px 'IBM Plex Sans Arabic',sans-serif;padding:3px 8px;border-radius:999px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)">${Number(r.offered_fare)} ${sym(r.currency)}</div>`
      L.marker([r.pickup.lat, r.pickup.lng], { icon: L.divIcon({ className: '', html, iconSize: [0, 0] }) }).addTo(jobs.current)
        .on('click', () => document.getElementById(`job-${r.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    })
    if (job) for (const [p, colour] of [[job.pickup, '#2B4521'], [job.dropoff, '#8A1C1C']] as const) {
      if (hasPoint(p)) L.circleMarker([p.lat, p.lng], { radius: 9, color: '#fff', weight: 3, fillColor: colour, fillOpacity: 1 }).addTo(jobs.current)
    }
  }, [ready, open, job?.id, job?.status])

  // خط السير للهدف: بيتحسب تاني لما الهدف يتغير أو السواق يتحرك 80 متر
  useEffect(() => {
    const L = (window as any).L
    if (!ready || !L) return
    const key = job ? `${job.id}:${job.status}` : ''
    if (!job || !me || !hasPoint(target)) {
      if (path.current) { map.current.removeLayer(path.current); path.current = null }
      routedKey.current = key; routedFrom.current = null; setRoute(null)
      return
    }
    if (key === routedKey.current && routedFrom.current && !far(routedFrom.current, me)) return
    const firstForJob = key !== routedKey.current
    routedKey.current = key; routedFrom.current = me
    getRoute(me, target).then((rt) => {
      if (!map.current || routedKey.current !== key) return
      if (path.current) map.current.removeLayer(path.current)
      const line: [number, number][] = rt ? rt.line : [[me.lat, me.lng], [target.lat, target.lng]]
      path.current = L.polyline(line, { color: '#2B4521', weight: 6, opacity: 0.85, dashArray: rt ? undefined : '8 10' }).addTo(map.current)
      setRoute(rt)
      if (firstForJob) map.current.fitBounds(path.current.getBounds(), { padding: [36, 36], maxZoom: 16 })
    })
  }, [ready, job?.id, job?.status, me?.lat, me?.lng])

  const recentre = () => { if (me && map.current) map.current.setView([me.lat, me.lng], 15) }

  return (
    <div className="relative overflow-hidden rounded-3xl bg-[#DDE5D8] shadow-[0_4px_18px_rgba(22,32,26,.18)]">
      <div ref={el} className="h-[300px] w-full" />
      {job && (
        <div className="absolute inset-x-3 top-3 z-[1000] rounded-2xl bg-white/95 px-3 py-2 text-sm shadow-[0_2px_10px_rgba(0,0,0,.2)]">
          <div className="truncate font-bold">{targetText}</div>
          <div className="text-xs text-[#55605A]">{!hasPoint(target) ? 'المكان من غير إحداثيات. كلّم الزبون وحدد معاه.' : !me ? 'بنحدد مكانك...' : route ? <span>على الطريق: <b dir="ltr">{route.km.toFixed(1)} كم</b> · <b dir="ltr">{Math.max(1, Math.round(route.min))} د</b></span> : 'خط مستقيم تقريبي. خط السير مش متاح دلوقتي.'}</div>
        </div>
      )}
      <button onClick={recentre} aria-label="مكاني" className="absolute bottom-3 end-3 z-[1000] flex h-11 w-11 items-center justify-center rounded-full bg-[#2B4521] text-white shadow-[0_2px_10px_rgba(0,0,0,.3)]"><LocateFixed size={20} aria-hidden /></button>
      {!job && <span className="absolute bottom-3 start-3 z-[1000] rounded-full bg-white/95 px-3 text-xs font-bold leading-7 text-[#2B4521]">{open.length} طلب مفتوح على الخريطة</span>}
    </div>
  )
}
