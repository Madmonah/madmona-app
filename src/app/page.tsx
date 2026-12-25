import HomeClient from '@/components/sharm/HomeClient'
import { getBoot, getWeather } from '@/lib/sharm'

// كل زيارة بتقرا من القاعدة: أي تغيير في الخدمات أو اللغات أو النصوص بيظهر فوراً من غير نشر.
export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const boot = await getBoot()
  if (!boot) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-[#2B4521] p-8 text-center text-white">
        <img src="/madmona-logo.png" alt="" width={72} height={72} className="rounded-2xl" />
        <h1 className="text-2xl font-bold">مضمونة · شرم الشيخ</h1>
        <p className="text-[#DCE6D6]">افتتاح تجريبي · Soft opening</p>
      </main>
    )
  }
  const weather = await getWeather(boot.city?.lat ?? 27.915, boot.city?.lng ?? 34.33)
  return <HomeClient boot={boot} weather={weather} />
}
