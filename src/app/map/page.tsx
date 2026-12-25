import Link from 'next/link'
import MapClient from '@/components/sharm/MapClient'
import { getBoot, getFares, getUsdRate } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'خريطة شرم الشيخ — مضمونة' }

export default async function MapPage() {
  const [boot, fares, usdRate] = await Promise.all([getBoot(), getFares(), getUsdRate()])
  if (!boot) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-8 text-center">
        <p>الخريطة مش متاحة دلوقتي. جرّب تاني بعد شوية.</p>
        <Link href="/" className="font-bold text-[#2B4521] underline">مضمونة</Link>
      </main>
    )
  }
  return <MapClient boot={boot} usdRate={usdRate} minUsd={fares.shop_trip_fee_usd || 5} />
}
