import MartClient from '@/components/sharm/MartClient'
import { getBoot, getFares } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'مطاعم وكافيهات شرم الشيخ: اطلب من المنيو أو احجز ترابيزة', description: 'منيو مطاعم وكافيهات شرم الشيخ بالأسعار: اطلب ويوصلك لحد الفندق والدفع كاش عند الاستلام، أو احجز ترابيزة. Restaurant and cafe menus in Sharm El Sheikh: order delivery or book a table.', alternates: { canonical: '/food' } }

export default async function Page() {
  const [boot, fares] = await Promise.all([getBoot(), getFares()])
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الخدمة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <MartClient boot={boot} fares={fares} kind="food" service="food" />
}
