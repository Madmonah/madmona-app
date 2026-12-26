import RentalsClient from '@/components/sharm/RentalsClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'احجز ترابيزة أو عرض في مطاعم وكافيهات شرم الشيخ', description: 'احجز ترابيزة أو عرض وجبة في مطاعم وكافيهات شرم الشيخ بسعر الفرد، والدفع في المكان. Book a table in Sharm El Sheikh restaurants and cafes.', alternates: { canonical: '/food/tables' } }

export default async function Page() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الصفحة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <RentalsClient boot={boot} type="table" />
}
