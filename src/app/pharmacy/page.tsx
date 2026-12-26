import MartClient from '@/components/sharm/MartClient'
import { getBoot, getFares } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: "صيدلية شرم الشيخ: توصيل أدوية للفندق", description: "اطلب من صيدلية في شرم الشيخ ويوصلك لحد الفندق: أدوية بدون روشتة، عناية ووقاية من الشمس وإسعافات أولية. الدفع عند الاستلام. Pharmacy delivery in Sharm El Sheikh.", alternates: { canonical: '/pharmacy' } }

export default async function Page() {
  const [boot, fares] = await Promise.all([getBoot(), getFares()])
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الخدمة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <MartClient boot={boot} fares={fares} kind="pharmacy" service="pharmacy" />
}
