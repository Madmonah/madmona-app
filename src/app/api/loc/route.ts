// استقبال موقع السواق من تطبيق تتبّع على موبايله (OwnTracks في وضع HTTP)، والشاشة مقفولة.
// العنوان فيه رمز خاص بالسواق (?k=...). القاعدة بتسجل الموقع والسواق «متاح» بس.
// بيقبل كمان صيغة OsmAnd البسيطة (?id=الرمز&lat=..&lon=..) اللي بتبعتها تطبيقات تتبّع تانية.
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const SB = process.env.NEXT_PUBLIC_SUPABASE_URL
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const num = (v: unknown) => (v === null || v === undefined || v === '' || !isFinite(Number(v)) ? null : Number(v))

async function save(token: string | null, lat: number | null, lng: number | null) {
  if (!SB || !KEY) return NextResponse.json({ error: 'not_configured' }, { status: 503 })
  if (!token) return NextResponse.json({ error: 'unknown' }, { status: 403 })
  if (lat === null || lng === null) return NextResponse.json([]) // رسائل التطبيق اللي مش مواقع (حالة، إعدادات)
  const r = await fetch(`${SB}/rest/v1/rpc/sharm_track_ping`, {
    method: 'POST', cache: 'no-store',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: token, p_lat: lat, p_lng: lng }),
  })
  const res = r.ok ? await r.json() : 'error'
  if (res === 'unknown') return NextResponse.json({ error: 'unknown' }, { status: 403 })
  if (res === 'error') return NextResponse.json({ error: 'error' }, { status: 502 })
  return NextResponse.json([]) // OwnTracks بيستنى مصفوفة فاضية
}

export async function POST(req: Request) {
  const q = new URL(req.url).searchParams
  const b: any = await req.json().catch(() => ({}))
  const c = b?.location?.coords
  return save(q.get('k') || q.get('id') || b?.device_id || null, num(b?.lat ?? c?.latitude ?? q.get('lat')), num(b?.lon ?? c?.longitude ?? q.get('lon')))
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  return save(q.get('k') || q.get('id'), num(q.get('lat')), num(q.get('lon')))
}
