import InstallClient from '@/components/sharm/InstallClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'نزّل التطبيق — مضمونة شرم الشيخ' }

export default async function InstallPage() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الصفحة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <InstallClient boot={boot} />
}
