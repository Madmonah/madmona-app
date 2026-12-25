// Is the public notification key built into the live driver and store pages? (Without it the phone cannot subscribe.)
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync('E:/madmona-app/.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]))
const local = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ''
for (const page of ['/driver', '/store']) {
  const html = await (await fetch('https://www.madmonacairo.com' + page, { cache: 'no-store' })).text()
  const srcs = [...new Set([...html.matchAll(/\/_next\/static\/chunks\/[A-Za-z0-9_\-./%[\]()]+\.js(?:\?[A-Za-z0-9_=&-]+)?/g)].map((m) => m[0]))]
  let js = ''
  for (const s of srcs) js += await (await fetch('https://www.madmonacairo.com' + s)).text()
  const keys = [...new Set(js.match(/B[A-Za-z0-9_-]{86}/g) || [])]
  console.log(page, { alertsCode: js.includes('sharm_push_subscribe'), keyInBundle: keys.length > 0, sameAsLocalKey: !!local && js.includes(local), localKeyLength: local.length })
}
