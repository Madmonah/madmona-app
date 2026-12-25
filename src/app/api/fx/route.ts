// أسعار العملات للواجهة. الرد بيتخزن على الشبكة 3 ساعات لو المصدر البنك المركزي، و15 دقيقة لو مصدر بديل،
// فموقع البنك ما بيتطلبش مع كل زيارة.
import { NextResponse } from 'next/server'
import { getFx } from '@/lib/fx'

export const dynamic = 'force-dynamic'

export async function GET() {
  const fx = await getFx()
  const ttl = fx.source === 'cbe' ? 10800 : 900
  return NextResponse.json(fx, { headers: { 'Cache-Control': `public, s-maxage=${ttl}, stale-while-revalidate=86400` } })
}
