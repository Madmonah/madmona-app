// Asks Supabase Auth where a Google sign-in started from each page would come back to.
// If a page is not on the project's redirect allow-list, Auth silently sends the person to the Site URL instead.
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync('E:/madmona-app/.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]))
const SB = env.NEXT_PUBLIC_SUPABASE_URL
for (const page of ['/join?kind=driver', '/join', '/driver', '/store', '/admin']) {
  const want = 'https://madmonacairo.com' + page
  const r = await fetch(`${SB}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(want)}`, { redirect: 'manual' })
  const loc = r.headers.get('location') || ''
  let back = '?'
  try {
    const state = new URL(loc).searchParams.get('state') || ''
    const payload = JSON.parse(Buffer.from(state.split('.')[1], 'base64url').toString('utf8'))
    back = payload.referrer || payload.redirect_to || JSON.stringify(Object.keys(payload))
  } catch (e) { back = 'could not read: ' + (loc.slice(0, 80) || r.status) }
  console.log(page.padEnd(20), '->', back, back === want ? 'OK' : 'NOT THE SAME PAGE')
}
