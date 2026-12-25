// مسح كل ملفات ومخازن المشروع القديم من Supabase Storage (بموافقة محمد ٢٥ ديسمبر ٢٠٢٦).
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const env = Object.fromEntries(
  readFileSync('E:/madmona-app/.env.local', 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]),
)
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)

const { data: buckets, error } = await sb.storage.listBuckets()
if (error) { console.log('listBuckets failed:', error.message); process.exit(1) }
console.log('buckets:', buckets.length)
for (const b of buckets) {
  const e1 = (await sb.storage.emptyBucket(b.id)).error
  const e2 = (await sb.storage.deleteBucket(b.id)).error
  console.log(b.id, e1 ? 'empty failed: ' + e1.message : 'emptied', '|', e2 ? 'delete failed: ' + e2.message : 'deleted')
}
const left = await sb.storage.listBuckets()
console.log('buckets left:', left.data?.length)
