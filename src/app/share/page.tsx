import ShareClient from '@/components/sharm/ShareClient'
import { getBoot, getFares } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'شير واكسب — مضمونة شرم الشيخ' }

export default async function SharePage() {
  const [boot, fares] = await Promise.all([getBoot(), getFares()])
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الصفحة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <ShareClient boot={boot} percent={fares.referral_percent ?? 50} days={fares.referral_days ?? 30} />
}
