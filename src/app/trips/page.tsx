import RentalsClient from '@/components/sharm/RentalsClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: "رحلات وسهرات شرم الشيخ: بحرية، سفاري وغطس", description: "احجز رحلة بحرية، سفاري، غطس وسنوركلينج أو سهرة في شرم الشيخ من منظم الرحلة مباشرة وبسعر الفرد. الدفع يوم الرحلة. Trips, safari, diving and night shows in Sharm El Sheikh.", alternates: { canonical: '/trips' } }

export default async function Page() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الصفحة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <RentalsClient boot={boot} type="trip" />
}
