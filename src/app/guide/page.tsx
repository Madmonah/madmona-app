import GuideClient from '@/components/sharm/GuideClient'
import { sharmDb, getBoot, getFares, type Place } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'دليل السائح في شرم الشيخ: طوارئ، مزارات مجانية، شواطئ وأسعار',
  description: 'دليل عملي لزيارة شرم الشيخ: أرقام الطوارئ، أماكن دخولها مجاني، أهم المزارات والشواطئ ومراكز الغطس، الصيدليات والمستشفيات والصرافة، أسعار العملات وتعريفة المشاوير. Sharm El Sheikh tourist guide: emergency numbers, free sights, beaches, diving and prices.',
  alternates: { canonical: '/guide' },
}

export default async function Page() {
  const [boot, fares, res] = await Promise.all([getBoot(), getFares(), sharmDb.rpc('sharm_places')])
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الخدمة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  // للصفحة دي بنبعت من كل مكان اللي بيتعرض بس
  const places = ((res.data as Place[]) || []).map((p) => ({ id: p.id, c: p.c, n: p.n, lat: p.lat, lng: p.lng, free: p.free, m: (p.m as any)?.photos?.[0] ? { photos: [(p.m as any).photos[0]] } : undefined })) as Place[]
  return <GuideClient boot={boot} places={places} fares={fares} />
}
