import JoinClient from '@/components/sharm/JoinClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: "سجّل نشاطك في Madmona مضمونة شرم الشيخ مجانًا", description: "سواق، سوبرماركت، صيدلية، مطعم، منظم رحلات، صاحب غرفة فندقية، سمسار، مكتب تأجير عربيات أو شركة سياحة في شرم الشيخ؟ سجّل مجانًا في دقيقتين ومن غير موافقات، والزبون بيدفعلك كاش.", alternates: { canonical: '/join' } }

export default async function JoinPage() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">التسجيل مش متاح دلوقتي. جرّب تاني بعد شوية.</main>
  return <JoinClient boot={boot} />
}
