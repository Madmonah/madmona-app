// Checks the live site after a deploy: saved pages (raw bytes from PowerShell) plus the public data API.
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire('E:/madmona-app/')
const read = (f) => (existsSync('E:/madmona-app/' + f) ? readFileSync('E:/madmona-app/' + f, 'utf8') : '')
const bad = (s) => /[\u2500-\u257F]/.test(s)
const mp = read('_live_map.html'), j = read('_live_join.html'), a = read('_live_admin.html')
console.log('map page', { loaded: mp.length > 0, freeChipText: mp.includes('الدخول مجاني'), freeForGuestsText: mp.includes('ببلاش للنزيل'), corrupted: bad(mp) })
console.log('join page', { loaded: j.includes('اختار نوع نشاطك'), accountReadyText: j.includes('حسابك شغال'), corrupted: bad(j) })
console.log('admin page', { loaded: a.includes('لوحة أدمن مضمونة'), corrupted: bad(a) })

const env = Object.fromEntries(readFileSync('E:/madmona-app/.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]))
const { createClient } = require('@supabase/supabase-js')
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
const places = (await sb.rpc('sharm_places')).data || []
const meta = (await sb.rpc('sharm_signup_meta')).data || []
const amen = (await sb.rpc('sharm_amenities')).data || {}
console.log('public data', {
  places: places.length,
  free: places.filter((p) => p.free === true).length,
  withServices: places.filter((p) => p.am?.length).length,
  withFreeGuestService: places.filter((p) => p.am?.some((x) => x.f === true)).length,
  withPrice: places.filter((p) => p.pf != null).length,
  amenityTypes: Object.keys(amen).length,
  signupFieldsAtFirstStep: Object.fromEntries(meta.map((k) => [k.code, k.fields.filter((f) => f.stage !== 'later').length])),
})
