'use client'

// خريطة صغيرة لتتبّع السواق أثناء المشوار أو التوصيل: السواق (بأفاتاره)، نقطة البداية والوصول (أخضر).
import { useEffect, useRef } from 'react'
import { loadLeaflet } from './leaflet'
import { avatarPin } from './Avatar'

type Pt = { lat?: number; lng?: number; avatar?: string } | null | undefined
const has = (p: Pt): p is { lat: number; lng: number } => !!p && typeof p.lat === 'number' && typeof p.lng === 'number'

export default function TrackMap({ driver, from, to }: { driver: Pt; from?: Pt; to?: Pt }) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<any>(null)
  const car = useRef<any>(null)

  useEffect(() => {
    let dead = false
    loadLeaflet().then((L) => {
      if (dead || !el.current || !has(driver)) return
      if (!map.current) {
        map.current = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([driver.lat, driver.lng], 14)
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map.current)
        const pts: [number, number][] = [[driver.lat, driver.lng]]
        for (const p of [from, to]) if (has(p)) { pts.push([p.lat, p.lng]); L.circleMarker([p.lat, p.lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#2B4521', fillOpacity: 1 }).addTo(map.current) }
        if (pts.length > 1) map.current.fitBounds(pts, { padding: [28, 28], maxZoom: 16 })
      }
      if (car.current) car.current.setLatLng([driver.lat, driver.lng])
      else car.current = L.marker([driver.lat, driver.lng], { interactive: false, icon: L.divIcon({ className: '', html: avatarPin(null, (driver as any).avatar, '#FA8125', 38, '🚕'), iconSize: [38, 38], iconAnchor: [19, 19] }) }).addTo(map.current)
    }).catch(() => {})
    return () => { dead = true }
  }, [driver?.lat, driver?.lng])

  useEffect(() => () => { try { map.current?.remove() } catch {} }, [])
  if (!has(driver)) return null
  return <div ref={el} className="mt-2 h-[180px] w-full overflow-hidden rounded-2xl bg-[#DDE5D8]" />
}
