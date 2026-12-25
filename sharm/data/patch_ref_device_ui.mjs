// One-off patch script (kept for the record): share-and-earn tied to the phone itself (a device id), not the number.
import { readFileSync, writeFileSync } from 'node:fs'
const ROOT = 'E:/madmona-app/'
let ok = true
function patch(file, pairs) {
  let s = readFileSync(ROOT + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of pairs) {
    if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, ':', a.slice(0, 80)); continue }
    s = s.replace(a, () => b)
  }
  writeFileSync(ROOT + file, s)
}
const C = 'src/components/sharm/'
patch(C + 'MartClient.tsx', [
  ["import { savedRef } from './ref'", "import { attachRef } from './ref'"],
  ["    if (savedRef()) sharmDb.rpc('sharm_ref_attach', { p_code: savedRef(), p_phone: form.phone }).then(() => {})\n", "    attachRef(form.phone)\n"],
])
patch(C + 'RideSheet.tsx', [
  ["import { savedRef } from './ref'", "import { attachRef } from './ref'"],
  ["    if (savedRef()) sharmDb.rpc('sharm_ref_attach', { p_code: savedRef(), p_phone: form.phone }).then(() => {})\n", "    attachRef(form.phone)\n"],
])
patch(C + 'JoinClient.tsx', [
  ["import { captureRef, savedRef } from './ref'", "import { captureRef, deviceId } from './ref'"],
  ["ref: savedRef() || undefined } })", "device: deviceId() || undefined } })"],
])
patch(C + 'ShareClient.tsx', [
  ["import PageShell from './PageShell'", "import PageShell from './PageShell'\nimport { deviceId } from './ref'"],
  ["{ p_name: form.name, p_phone: form.phone })", "{ p_name: form.name, p_phone: form.phone, p_device: deviceId() || null })"],
  ["{t('share_how').replace('{p}', String(percent)).replace('{d}', String(days))}", "{(percent === 50 ? t('share_half') : t('share_how')).replace('{p}', String(percent)).replace('{d}', String(days))} {t('share_device_note')}"],
  ["{([['share_people', String(Number(stats.providers) + Number(stats.customers))],", "{([['share_devices', String(Number(stats.devices || 0))], ['share_people', String(Number(stats.providers) + Number(stats.customers))],"],
  ['<div key={k} className="flex items-center justify-between gap-3 py-3 text-sm">', '<div key={k} data-k={k} className="flex items-center justify-between gap-3 py-3 text-sm">'],
])
console.log('all anchors ok:', ok)
