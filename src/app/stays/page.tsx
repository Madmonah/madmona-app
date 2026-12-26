import RentalsClient from '@/components/sharm/RentalsClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: "غرف ووحدات فندقية للإيجار في شرم الشيخ", description: "غرف وشاليهات وشقق فندقية للإيجار في فنادق ومنتجعات شرم الشيخ، من صاحبها أو السمسار مباشرة وبسعر الليلة. الدفع عند الوصول. Hotel rooms and units for rent in Sharm El Sheikh.", alternates: { canonical: '/stays' } }

export default async function Page() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الصفحة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <RentalsClient boot={boot} type="stay" />
}
