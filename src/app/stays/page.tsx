import RentalsClient from '@/components/sharm/RentalsClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'شاليهات وغرف فندقية للإيجار — مضمونة شرم الشيخ' }

export default async function Page() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الصفحة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <RentalsClient boot={boot} type="stay" />
}
