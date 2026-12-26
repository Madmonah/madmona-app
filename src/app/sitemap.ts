import type { MetadataRoute } from 'next'
import { sharmDb, type Place } from '@/lib/sharm'

export const revalidate = 3600

const SITE = 'https://www.madmonacairo.com'

// خريطة الموقع: الصفحات الأساسية + صفحة لكل مكان على الخريطة
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()
  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE}/map`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    ...['stays', 'cars', 'trips', 'food', 'food/tables', 'mart', 'pharmacy'].map((p) => ({ url: `${SITE}/${p}`, lastModified: now, changeFrequency: 'daily' as const, priority: 0.8 })),
    ...['guide', 'join', 'share', 'install'].map((p) => ({ url: `${SITE}/${p}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.5 })),
  ]
  const { data } = await sharmDb.rpc('sharm_places')
  const places = ((data as Place[]) || []).map((p) => ({
    url: `${SITE}/place/${p.id}`, lastModified: now, changeFrequency: 'weekly' as const,
    priority: p.c === 'hotel' || p.c === 'sight' ? 0.7 : 0.6,
  }))
  return [...pages, ...places]
}
