// إشعارات الموبايل (Web Push) للمحل والسواقين. الصفحة بتنادي هنا بعد ما طلب أو مشوار يتسجل،
// والقاعدة (sharm_push_claim) هي اللي بتحدد مين يتبعتله وبتضمن إن كل طلب يتبعت مرة واحدة،
// فمناداة العنوان ده من أي حد ما تبعتش إشعارات زيادة.
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const SB = process.env.NEXT_PUBLIC_SUPABASE_URL
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const PUB = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
const PRIV = process.env.VAPID_PRIVATE_KEY
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function rpc(fn: string, body: unknown): Promise<any> {
  const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, {
    method: 'POST', cache: 'no-store',
    headers: { apikey: KEY!, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  return r.ok ? r.json() : null
}

export async function GET() {
  return NextResponse.json({ configured: !!(SB && KEY && PUB && PRIV) })
}

export async function POST(req: Request) {
  if (!(SB && KEY && PUB && PRIV)) return NextResponse.json({ sent: 0, configured: false })
  const b = await req.json().catch(() => null)
  if (!b || !['order', 'delivery', 'ride', 'rental', 'c_order', 'c_ride', 'c_rental'].includes(b.kind) || !UUID.test(String(b.id))) return NextResponse.json({ sent: 0 }, { status: 400 })
  const claim = String(b.kind).startsWith('c_') ? await rpc('sharm_push_claim_customer', { p_kind: String(b.kind).slice(2), p_id: b.id }) : b.kind === 'rental' ? await rpc('sharm_push_claim_rental', { p_id: b.id }) : await rpc('sharm_push_claim', { p_kind: b.kind, p_id: b.id })
  if (!claim?.subs?.length) return NextResponse.json({ sent: 0 })
  const toCustomer = String(b.kind).startsWith('c_')

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const webpush = require('web-push')
  const mail = process.env.VAPID_EMAIL || 'madmona@madmonacairo.com'
  webpush.setVapidDetails(mail.startsWith('mailto:') ? mail : `mailto:${mail}`, PUB, PRIV)
  // للزبون: كل موبايل بياخد النص بلغته. لمقدم الخدمة: الإشعار بيفضل ظاهر لحد ما يفتحه.
  const payloadFor = (s: any) => JSON.stringify(toCustomer ? { title: s.title, body: s.body, url: claim.url } : { title: claim.title, body: claim.body, url: claim.url, sticky: true })
  let sent = 0
  await Promise.all(claim.subs.map(async (s: any) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payloadFor(s), { TTL: 300, urgency: 'high' })
      sent++
    } catch (e: any) {
      // الاشتراك اتلغى من الموبايل: نشيله
      if (e?.statusCode === 404 || e?.statusCode === 410) await rpc(toCustomer ? 'sharm_push_remove_customer' : 'sharm_push_remove', { p_endpoint: s.endpoint })
    }
  }))
  return NextResponse.json({ sent })
}
