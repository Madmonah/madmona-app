import MartClient from '@/components/sharm/MartClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'صيدلية — مضمونة شرم الشيخ' }

export default async function Page() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الخدمة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <MartClient boot={boot} kind="pharmacy" service="pharmacy" />
}
