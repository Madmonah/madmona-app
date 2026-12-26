import InstallClient from '@/components/sharm/InstallClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: "نزّل تطبيق Madmona مضمونة شرم الشيخ", description: "ثبّت تطبيق مضمونة على موبايلك من المتصفح مباشرة: مشاوير، غرف فندقية، عربيات، رحلات وخريطة شرم الشيخ بتسع لغات.", alternates: { canonical: '/install' } }

export default async function InstallPage() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الصفحة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <InstallClient boot={boot} />
}
