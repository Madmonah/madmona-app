// One-off patch script (kept for the record): commission rates, settings and the commissions ledger in the admin
// panel, plus the "commission due" line in the store and driver dashboards.
import { readFileSync, writeFileSync } from 'node:fs'

const ROOT = 'E:/madmona-app/src/'
let ok = true
const read = (f) => readFileSync(ROOT + f, 'utf8').replace(/\r\n/g, '\n')
function patch(file, pairs) {
  let s = read(file)
  for (const [a, b] of pairs) {
    if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, ':', a.slice(0, 70).replace(/\n/g, ' ')); continue }
    s = s.replace(a, () => b)
  }
  writeFileSync(ROOT + file, s)
}

patch('components/sharm/AdminClient.tsx', [
  ["import PlaceEditor from './PlaceEditor'", "import PlaceEditor from './PlaceEditor'\nimport CommissionPanel from './CommissionPanel'"],
  ['      <PlaceEditor />', '      <CommissionPanel />\n\n      <PlaceEditor />'],
])
patch('components/sharm/StoreClient.tsx', [
  ["import { sharmAuth as db } from '@/lib/sharmAuth'", "import { sharmAuth as db } from '@/lib/sharmAuth'\nimport CommissionDue from './CommissionDue'"],
  ['مضمونة بتاخد نسبتها بس.</div>', 'مضمونة بتاخد نسبتها بس.</div>\n      <CommissionDue id={sid} />'],
])
patch('components/sharm/DriverClient.tsx', [
  ["import { sharmAuth as db } from '@/lib/sharmAuth'", "import { sharmAuth as db } from '@/lib/sharmAuth'\nimport CommissionDue from './CommissionDue'"],
  ['مضمونة بتاخد نسبتها بس.</div>', 'مضمونة بتاخد نسبتها بس.</div>\n      <CommissionDue id={did} />'],
])
console.log('all anchors ok:', ok)
