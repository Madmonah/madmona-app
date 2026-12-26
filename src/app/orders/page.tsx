import OrdersClient from '@/components/sharm/OrdersClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'طلباتي', description: 'تابع طلباتك ومشاويرك وحجوزاتك في مضمونة شرم الشيخ لحظة بلحظة.', robots: { index: false, follow: false } }

export default async function Page() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الخدمة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <OrdersClient boot={boot} />
}
