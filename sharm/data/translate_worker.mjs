// مترجم الطابور المجاني: بيسحب المهام المنتظرة من sharm.translation_queue، يترجمها على MyMemory (خدمة مجانية رسمية)،
// ويرجّعها بـ apply_translation. بيقف لوحده لما حصة اليوم تخلص، وتشغّله تاني بكرة يكمّل.
// الحصة: 5,000 حرف/يوم من غير إيميل، 50,000 حرف/يوم لو اتحط إيميل في MYMEMORY_EMAIL.
// التشغيل: node sharm/data/translate_worker.mjs
import { execFileSync } from 'node:child_process'
import { writeFileSync, appendFileSync } from 'node:fs'

const DIR = 'E:/madmona-app/sharm/data'
const LOG = `${DIR}/translate.log`
const EMAIL = process.env.MYMEMORY_EMAIL || 'madmona@madmonacairo.com'
const CODE = { zh: 'zh-CN', default: 'en' }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (s) => appendFileSync(LOG, `${new Date().toISOString()} ${s}\n`)
const sql = (args) => execFileSync('supabase', ['db', 'query', '--linked', ...args], { cwd: 'E:/madmona-app', shell: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 })

function nextBatch() {
  // الوصف الأول (محتوى حقيقي)، وبعده أسماء الأماكن
  const out = sql(['-o', 'json', `"select id, source_lang, target_lang, source_text from sharm.translation_queue where status = 'pending' and length(source_text) <= 480 order by (column_name = 'name'), id limit 60"`])
  return JSON.parse(out.slice(out.indexOf('[')))
}
function save(done) {
  if (!done.length) return
  const f = `${DIR}/_tr_apply.sql`
  writeFileSync(f, `select count(*) from (select sharm.apply_translation(x.id, x.t, 'mymemory') from jsonb_to_recordset($tr$${JSON.stringify(done)}$tr$::jsonb) as x(id bigint, t text)) s;`)
  sql(['-f', f])
}

let total = 0, chars = 0, quota = false
while (!quota) {
  const jobs = nextBatch()
  if (!jobs.length) { log('queue empty'); break }
  const done = []
  for (const j of jobs) {
    const pair = `${CODE[j.source_lang] || j.source_lang}|${CODE[j.target_lang] || j.target_lang}`
    const u = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(j.source_text)}&langpair=${encodeURIComponent(pair)}${EMAIL ? `&de=${encodeURIComponent(EMAIL)}` : ''}`
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(30000) })
      const d = await r.json()
      const t = d?.responseData?.translatedText || ''
      if (r.status === 429 || /MYMEMORY WARNING|QUOTA|LIMIT/i.test(t) || /QUOTA|LIMIT/i.test(String(d?.responseDetails || ''))) { quota = true; break }
      if (d?.responseStatus == 200 && t.trim()) { done.push({ id: j.id, t: t.trim() }); chars += j.source_text.length }
    } catch {}
    await sleep(1200)
  }
  save(done)
  total += done.length
  log(`batch saved ${done.length}/${jobs.length} | total ${total} | chars ${chars}${quota ? ' | daily quota reached' : ''}`)
  if (!done.length && !quota) { log('no progress, stopping'); break }
}
log(`STOP total ${total} chars ${chars}`)
