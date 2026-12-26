// One-off patch (kept for the record): the mart, ride and booking screens now save every order on the phone
// ("My orders") and show the shared detail card with the tracking map; robots and the UI test follow the new tab.
import { readFileSync, writeFileSync } from 'node:fs'
const ROOT = 'E:/madmona-app/'
let ok = true
const edit = (file, fn) => {
  const p = ROOT + file
  let s = readFileSync(p, 'utf8').replace(/\r\n/g, '\n')
  const miss = (a) => { ok = false; console.log('ANCHOR MISSING in', file, '->', a.slice(0, 70)) }
  const api = {
    rep(a, b) { if (!s.includes(a)) return miss(a); s = s.replace(a, () => b) },
    cut(a, b, w) { const i = s.indexOf(a), j = b == null ? s.length : s.indexOf(b, i + 1); if (i < 0 || j < 0) return miss(i < 0 ? a : b); s = s.slice(0, i) + w + s.slice(j) },
    all(re, b) { s = s.replace(re, b) },
  }
  fn(api)
  writeFileSync(p, s)
}
const IMPORTS = "import NotifyMe from './NotifyMe'\nimport TrackMap from './TrackMap'\nimport { Avatar } from './Avatar'\n"
const ALL = `<Link href="/orders" className="flex h-12 items-center justify-center rounded-2xl bg-[#2B4521] text-sm font-bold text-white">{t('all_orders')}</Link>`

edit('src/components/sharm/MartClient.tsx', (f) => {
  f.rep(IMPORTS, "import NotifyMe from './NotifyMe'\nimport { OrderCard } from './Activity'\nimport { remember } from './my'\n")
  f.rep("    attachRef(form.phone)\n    setOrder({", "    attachRef(form.phone)\n    remember('order', (data as any).id)\n    setOrder({")
  f.cut("  const raise = async () => {", "  const back = () =>", '')
  f.cut(`          <section className="rounded-2xl bg-white p-4">\n            <div className="text-xs text-[#55605A]">{t('order_status')}</div>`,
    "          <button onClick={() => { setOrder(null); setStep('stores'); setStore(null) }}",
    `          <OrderCard o={order} t={t} lang={lang} fx={fx} onChange={refresh} open />\n          ${ALL}\n`)
})

edit('src/components/sharm/RideSheet.tsx', (f) => {
  f.rep(IMPORTS, "import NotifyMe from './NotifyMe'\nimport { RideCard } from './Activity'\nimport { remember } from './my'\n")
  f.rep("import { useEffect, useState } from 'react'\n", "import Link from 'next/link'\nimport { useEffect, useState } from 'react'\n")
  f.rep("    attachRef(form.phone)\n    const r = await", "    attachRef(form.phone)\n    remember('ride', (data as any).id)\n    const r = await")
  f.cut("  const accept = async (offerId: string) => {", "  const canSend =",
    "  const reload = async () => { const r = await sharmDb.rpc('sharm_ride', { p_id: ride.id }); if (r.data) setRide(r.data) }\n")
  f.cut(`        {ride && (\n          <div className="mt-3 flex flex-col gap-3">`, null,
    `        {ride && (\n          <div className="mt-3 flex flex-col gap-3">\n            <RideCard r={ride} t={t} lang={lang} fx={fx} onChange={reload} open />\n            <NotifyMe t={t} lang={lang} phone={form.phone} />\n            ${ALL}\n          </div>\n        )}\n      </div>\n    </div>\n  )\n}\n`)
})

edit('src/components/sharm/RentalsClient.tsx', (f) => {
  f.rep("import NotifyMe from './NotifyMe'\n\nexport const listingPhoto", "import NotifyMe from './NotifyMe'\nimport { remember } from './my'\n\nexport const listingPhoto")
  f.rep("    attachRef(form.phone)\n    fetch('/api/push'", "    attachRef(form.phone)\n    remember('rental', b.id)\n    fetch('/api/push'")
})

edit('src/components/sharm/OrdersClient.tsx', (f) => {
  f.cut("      {ready && myList().length > 0 && rows.length === 0 &&", "    </PageShell>", '')
  f.rep("import { loadActivity, isActive, remember, myList, type Activity, type MyKind } from './my'", "import { loadActivity, isActive, remember, type Activity, type MyKind } from './my'")
})

edit('src/app/robots.ts', (f) => f.rep("'/host', '/api/'", "'/host', '/orders', '/api/'"))

edit('sharm/data/e2e_ui.mjs', (f) => {
  f.all(/locator\('nav a'\)/g, "locator('nav a[data-tab]')")
  f.all(/tabs === 5/g, 'tabs === 6')
  f.all(/(nav a\[data-tab\]'\)\.count\(\) === )5/g, '$16')
  f.all(/has five working bottom tabs/g, 'has six working bottom tabs')
  f.all(/with its five tabs/g, 'with its six tabs')
  f.all(/has the five bottom tabs/g, 'has the six bottom tabs')
})
console.log('all ok:', ok)
