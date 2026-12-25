// مضمونة (النسخة الجديدة) — كل اللي الواجهة بتقراه جاي من القاعدة عن طريق دالتين عامتين.
import { createClient } from '@supabase/supabase-js'

export const sharmDb = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: { persistSession: false, autoRefreshToken: false },
    // Next.js caches server-side fetches (POST included) across deployments.
    // Every database read must be fresh, so caching is switched off here.
    global: { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, { ...init, cache: 'no-store' }) },
  },
)

export type I18n = Record<string, string>

export interface Boot {
  languages: { code: string; name: string; dir: 'ltr' | 'rtl' }[]
  services: { code: string; name: I18n; icon: string | null; payment: string; config?: { href?: string } | null }[]
  categories: { code: string; name: I18n }[]
  city: { slug: string; name: I18n; lat: number; lng: number } | null
  soft_opening: boolean
  strings: Record<string, I18n>
  place_count: number
}

export interface Weather { air: number | null; sea: number | null }

export interface Place {
  id: string; c: string; n: I18n; d?: I18n; lat: number; lng: number
  ph?: string; w?: string; h?: string; m?: any; r?: number; rc?: number
}

/** النص باللغة المطلوبة، وإلا إنجليزي، وإلا عربي، وإلا أي لغة موجودة. */
export function pick(o: I18n | null | undefined, lang: string): string {
  if (!o) return ''
  return o[lang] || o.en || o.ar || o.default || Object.values(o)[0] || ''
}

export async function getBoot(): Promise<Boot | null> {
  const { data, error } = await sharmDb.rpc('sharm_bootstrap')
  if (error) { console.error('sharm_bootstrap failed:', error.message); return null }
  return data as Boot
}

/** درجة حرارة الجو ومية البحر من Open-Meteo (مجاني ومن غير مفتاح). أي فشل = الخانة ما تظهرش. */
export async function getWeather(lat: number, lng: number): Promise<Weather> {
  const out: Weather = { air: null, sea: null }
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m`, { next: { revalidate: 1800 } })
    const v = r.ok ? (await r.json())?.current?.temperature_2m : null
    if (typeof v === 'number') out.air = Math.round(v)
  } catch {}
  try {
    const r = await fetch(`https://marine-api.open-meteo.com/v1/marine?latitude=${lat}&longitude=${lng}&current=sea_surface_temperature`, { next: { revalidate: 1800 } })
    const v = r.ok ? (await r.json())?.current?.sea_surface_temperature : null
    if (typeof v === 'number') out.sea = Math.round(v)
  } catch {}
  return out
}

export interface Trending { id: string; c: string; n: I18n; lat: number; lng: number; img?: string; v: number }

/** الأماكن الأكتر زيارة في آخر 7 أيام (ولو لسه مفيش زيارات: الأماكن اللي ليها صور ووصف). */
export async function getTrending(limit = 12): Promise<Trending[]> {
  const { data, error } = await sharmDb.rpc('sharm_trending', { p_limit: limit })
  return error ? [] : ((data as Trending[]) || [])
}
