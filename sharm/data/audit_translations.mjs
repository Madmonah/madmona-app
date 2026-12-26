// Translation audit: every text key the pages ask for (t('key'), plus the status keys built at run time) must exist
// in all nine languages. Usage: node audit_translations.mjs strings.csv   (csv: key,language_code from the database)
import { readFileSync, readdirSync } from 'node:fs'
const DIR = 'E:/madmona-app/src/components/sharm/'
const keys = new Set()
for (const f of readdirSync(DIR).filter((x) => /\.tsx?$/.test(x))) {
  const s = readFileSync(DIR + f, 'utf8')
  // pages that are Arabic-only by design (provider and admin dashboards) do not use t()
  for (const m of s.matchAll(/\bt\('([a-z0-9_]+)'\)/g)) keys.add(m[1])
}
for (const st of ['new', 'accepted', 'rejected', 'on_the_way', 'delivered', 'cancelled', 'returning', 'returned']) keys.add('st_' + st)
for (const st of ['searching', 'accepted', 'started', 'done', 'cancelled', 'returning', 'returned']) keys.add('rs_' + st)
const LANGS = ['ar', 'en', 'ru', 'uk', 'it', 'de', 'pl', 'zh', 'ja', 'es']
const have = new Set(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).slice(1).filter(Boolean).map((l) => l.replace(/^"|"$/g, '')))
const missing = {}
for (const k of keys) for (const l of LANGS) if (!have.has(`${k},${l}`)) (missing[k] ||= []).push(l)
console.log('keys used by the pages:', keys.size, '| languages:', LANGS.length, '| key/language pairs missing:', Object.values(missing).flat().length)
for (const [k, ls] of Object.entries(missing)) console.log('  missing', k, '->', ls.join(','))
