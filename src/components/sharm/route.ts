// خط السير على الطرق بين نقطتين، من خدمات OpenStreetMap المجانية (من غير مفتاح ولا تكلفة).
// دي سيرفرات مجتمعية من غير ضمان تشغيل: لو الاتنين ما ردّوش بنرجّع null والخريطة ترسم خط مستقيم.
export type LatLng = { lat: number; lng: number }
export type Route = { line: [number, number][]; km: number; min: number }

const HOSTS = [
  'https://routing.openstreetmap.de/routed-car/route/v1/driving/',
  'https://router.project-osrm.org/route/v1/driving/',
]

export async function getRoute(a: LatLng, b: LatLng): Promise<Route | null> {
  for (const host of HOSTS) {
    try {
      const r = await fetch(`${host}${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`, { signal: AbortSignal.timeout(9000) })
      const j = r.ok ? await r.json() : null
      const rt = j?.code === 'Ok' ? j.routes?.[0] : null
      if (rt) return { line: rt.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]]), km: rt.distance / 1000, min: rt.duration / 60 }
    } catch {}
  }
  return null
}

export const hasPoint = (p: any): p is LatLng => !!p && typeof p.lat === 'number' && typeof p.lng === 'number'
