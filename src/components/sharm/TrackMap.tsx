'use client'

// خريطة تتبّع المشوار أو التوصيل للزبون:
//  - بتظهر من أول لحظة بنقطة البداية (A) والوصول (B)، مش بس لما موقع السواق يوصل.
//  - أول ما سواق يقبل بيظهر بأفاتاره، وخط السير على الطرق منه للزبون (أو للوجهة بعد ما الرحلة تبدأ) ومعاه المسافة والوقت.
//  - لو موقع السواق مش واصل بنقول كده بصراحة بدل ما الخريطة تختفي.
import { useEffect, useRef, useState } from 'react'
import { haversine } from '@/lib/sharm'
import { loadLeaflet } from './leaflet'
import { avatarPin } from './Avatar'
import { getRoute, hasPoint, type LatLng } from './route'

type Pt = { lat?: number; lng?: number; avatar?: string; seen_sec?: number } | null | undefined

const dot = (bg: string, label: string) =>
  `<div style="width:26px;height:26px;border-radius:50%;background:${bg};border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);color:#fff;display:flex;align-items:center;justify-content:center;font:700 12px sans-serif">${label}</div>`

export default function TrackMap({ driver, from, to, status, t, note, toStore, etaKey, icon }: {
  driver: Pt; from?: Pt; to?: Pt; status?: string; t: (k: string) => string; note?: string
  /** نص المسافة والوقت لما اللي بيتحرك مش سواق مشوار (توصيل المكان نفسه)، وأيقونته */
  etaKey?: string; icon?: string
  /** توصيل طلب: بعد القبول السواق رايح المحل الأول مش للزبون */
  toStore?: boolean
}) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<any>(null)
  const car = useRef<any>(null)
  const line = useRef<any>(null)
  const dots = useRef<any[]>([])
  const drawn = useRef('')
  const routed = useRef<{ key: string; at: number; a: LatLng | null }>({ key: '', at: 0, a: null })
  const gone = useRef(false)
  const [eta, setEta] = useState<{ km: number; min: number } | null>(null)

  const d = hasPoint(driver) ? driver : null
  const a = hasPoint(from) ? from : null
  const b = hasPoint(to) ? to : null
  const live = status === 'accepted' || status === 'started' || status === 'returning'
  // السواق رايح فين دلوقتي: للزبون/المحل بعد القبول، وللوجهة بعد ما الرحلة تبدأ
  const target = status === 'started' ? b : status === 'accepted' || status === 'returning' ? a : null
  const legFrom = d && target ? d : a
  const legTo = d && target ? target : b
  const any = !!(a || b || d)
  const key = [a?.lat, a?.lng, b?.lat, b?.lng, !!d, status].join('|')

  useEffect(() => {
    gone.current = false
    if (!any) return
    loadLeaflet().then(async (L) => {
      if (gone.current || !el.current) return
      if (map.current && map.current.getContainer() !== el.current) { try { map.current.remove() } catch {} map.current = null; car.current = null; line.current = null; dots.current = []; drawn.current = '' }
      if (!map.current) {
        const c = (d || a || b) as LatLng
        map.current = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([c.lat, c.lng], 14)
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map.current)
      }
      const m = map.current
      if (drawn.current !== key) {
        drawn.current = key
        dots.current.forEach((x) => x.remove()); dots.current = []
        if (a) dots.current.push(L.marker([a.lat, a.lng], { interactive: false, icon: L.divIcon({ className: '', html: dot('#2B4521', 'A'), iconSize: [26, 26], iconAnchor: [13, 13] }) }).addTo(m))
        if (b) dots.current.push(L.marker([b.lat, b.lng], { interactive: false, icon: L.divIcon({ className: '', html: dot('#C2410C', 'B'), iconSize: [26, 26], iconAnchor: [13, 13] }) }).addTo(m))
        const pts = [a, b, d].filter(Boolean).map((p: any) => [p.lat, p.lng]) as [number, number][]
        if (pts.length > 1) m.fitBounds(pts, { padding: [36, 36], maxZoom: 16 }); else m.setView(pts[0], 15)
      }
      if (d) {
        if (car.current) car.current.setLatLng([d.lat, d.lng])
        else car.current = L.marker([d.lat, d.lng], { interactive: false, zIndexOffset: 500, icon: L.divIcon({ className: '', html: avatarPin(null, (d as any).avatar, '#FA8125', 40, icon || '🚕'), iconSize: [40, 40], iconAnchor: [20, 20] }) }).addTo(m)
      } else if (car.current) { car.current.remove(); car.current = null }

      if (!legFrom || !legTo) { line.current?.remove(); line.current = null; setEta(null); return }
      const rk = `${legTo.lat},${legTo.lng}|${status}|${!!d}`
      const moved = routed.current.a ? haversine(routed.current.a.lat, routed.current.a.lng, legFrom.lat, legFrom.lng) : 99
      if (routed.current.key === rk && !(moved > 0.15 && Date.now() - routed.current.at > 20000)) return
      routed.current = { key: rk, at: Date.now(), a: { lat: legFrom.lat, lng: legFrom.lng } }
      const r = await getRoute(legFrom, legTo)
      if (gone.current || !map.current) return
      line.current?.remove()
      line.current = L.polyline(r ? r.line : [[legFrom.lat, legFrom.lng], [legTo.lat, legTo.lng]], { color: '#2B4521', weight: 5, opacity: 0.85, dashArray: r ? undefined : '8 8', interactive: false }).addTo(map.current)
      const km = r ? r.km : haversine(legFrom.lat, legFrom.lng, legTo.lat, legTo.lng) * 1.3
      setEta({ km, min: r ? r.min : km * 2 })
    }).catch(() => {})
  }, [key, d?.lat, d?.lng]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { gone.current = true; try { map.current?.remove() } catch {} map.current = null }, [])

  const fill = (k: string) => t(k).replace('{km}', eta ? (eta.km < 10 ? eta.km.toFixed(1) : String(Math.round(eta.km))) : '').replace('{min}', eta ? String(Math.max(1, Math.round(eta.min))) : '')
  const stale = d && Number((driver as any)?.seen_sec) > 180 ? t('trk_last_seen').replace('{min}', String(Math.round(Number((driver as any).seen_sec) / 60))) : ''
  const msg = note
    || (status === 'searching' ? t('trk_wait_driver')
      : live && !d ? t('trk_no_loc')
      : status === 'accepted' && toStore ? t('trk_to_store')
      : live && eta ? fill(status === 'started' ? (etaKey || 'trk_to_dest') : 'trk_driver_to_you')
      : '')

  if (!any && !msg) return null
  return (
    <div data-track={d ? 'live' : any ? 'route' : 'none'} className="mt-2 overflow-hidden rounded-2xl border border-[#DDE3D8] bg-white">
      {any && <div ref={el} className="h-[220px] w-full bg-[#DDE5D8]" />}
      {(msg || stale) && (
        <p className={`px-3.5 py-2.5 text-[13px] font-bold leading-5 ${live && !d ? 'bg-[#FDE7D3] text-[#7A3A05]' : 'bg-[#EEF3EA] text-[#2B4521]'}`}>
          {msg}{stale && <span className="block text-xs font-semibold text-[#7A3A05]">{stale}</span>}
        </p>
      )}
    </div>
  )
}
