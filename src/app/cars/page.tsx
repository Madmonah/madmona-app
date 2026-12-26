import RentalsClient from '@/components/sharm/RentalsClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: "إيجار عربيات في شرم الشيخ بالسعر اليومي", description: "عربيات للإيجار في شرم الشيخ من مكاتب التأجير مباشرة: اقتصادية، سيدان، SUV وفان، بسواق أو من غير. الدفع عند الاستلام. Car rental in Sharm El Sheikh.", alternates: { canonical: '/cars' } }

export default async function Page() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الصفحة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <RentalsClient boot={boot} type="car" />
}
