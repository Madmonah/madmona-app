// Removes what an interrupted test run can leave behind: temporary test accounts (…@madmona-test.invalid) and
// the files they uploaded. Usage: node e2e_orphans.mjs <file with "bucket,path" lines of files owned by test accounts>
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire('E:/madmona-app/')
const { createClient } = require('@supabase/supabase-js')
const env = Object.fromEntries(readFileSync('E:/madmona-app/.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]))
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

let files = 0
const list = process.argv[2]
if (list && existsSync(list)) {
  for (const line of readFileSync(list, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.includes(','))) {
    const [bucket, ...rest] = line.split(',')
    if (!['provider-docs', 'avatars'].includes(bucket)) continue
    const { error } = await admin.storage.from(bucket).remove([rest.join(',')])
    if (!error) files++
  }
}
let users = 0
const { data } = await admin.auth.admin.listUsers({ perPage: 200 })
for (const u of data?.users || []) {
  if (/^e2e-.*@madmona-test\.invalid$/.test(u.email || '')) { await admin.auth.admin.deleteUser(u.id); users++ }
}
console.log(`removed ${files} test files and ${users} test accounts`)
