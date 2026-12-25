import JoinClient from '@/components/sharm/JoinClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'سجّل نشاطك — مضمونة شرم الشيخ' }

export default async function JoinPage() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">التسجيل مش متاح دلوقتي. جرّب تاني بعد شوية.</main>
  return <JoinClient boot={boot} />
}
