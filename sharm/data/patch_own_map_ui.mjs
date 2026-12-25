// One-off patch script (kept for the record): driver works on our own map (position, open requests, road route),
// avatars for drivers and on the maps, and the tracking-app checks removed from the live test.
import { readFileSync, writeFileSync } from 'node:fs'

let ok = true
function patch(file, pairs, root = 'E:/madmona-app/src/') {
  let s = readFileSync(root + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of pairs) {
    const hit = a instanceof RegExp ? a.test(s) : s.includes(a)
    if (!hit) { ok = false; console.log('ANCHOR MISSING in', file, ':', String(a).slice(0, 80).replace(/\n/g, ' ')); continue }
    s = s.replace(a, () => b)
  }
  writeFileSync(root + file, s)
}

patch('components/sharm/DriverClient.tsx', [
  ["import DriverLocation from './DriverLocation'", "import DriverLocation from './DriverLocation'\nimport DriverMap from './DriverMap'\nimport { AvatarPicker } from './Avatar'"],
  ["  const [err, setErr] = useState('')", "  const [err, setErr] = useState('')\n  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null)"],
  ['      <DriverLocation id={did} on={!!me?.is_available} />',
   `      <DriverMap me={pos} name={pick(me?.name, 'ar')} avatar={me?.avatar_path} open={board.open} mine={board.mine} />
      <DriverLocation id={did} on={!!me?.is_available} onPos={setPos} />
      <AvatarPicker id={did} name={pick(me?.name, 'ar')} path={me?.avatar_path} onChange={loadMe} />`],
  // خط السير بقى على خريطتنا، فلينكات خرايط جوجل اتشالت
  [/\{mapLink\(r\.pickup\) && <>[\s\S]*?<\/>\}/, ''],
  [/\{mapLink\(r\.dropoff\) && <>[\s\S]*?<\/>\}/, ''],
  [/const mapLink = .*\n/, ''],
  ["        <div key={r.id} className={`${CARD} flex flex-col gap-2`}>", "        <div key={r.id} id={`job-${r.id}`} className={`${CARD} flex flex-col gap-2`}>"],
])

patch('components/sharm/TrackMap.tsx', [
  ["import { loadLeaflet } from './leaflet'", "import { loadLeaflet } from './leaflet'\nimport { avatarPin } from './Avatar'"],
  ["type Pt = { lat?: number; lng?: number } | null | undefined", "type Pt = { lat?: number; lng?: number; avatar?: string } | null | undefined"],
  ["html: '<div style=\"font-size:26px;line-height:26px\">🚕</div>', iconSize: [26, 26], iconAnchor: [13, 13]", "html: avatarPin(null, driver.avatar, '#FA8125', 38, '🚕'), iconSize: [38, 38], iconAnchor: [19, 19]"],
  ["السواق (برتقالي)", "السواق (بأفاتاره)"],
])

patch('components/sharm/MapClient.tsx', [
  ["import { loadLeaflet } from './leaflet'", "import { loadLeaflet } from './leaflet'\nimport { avatarPin } from './Avatar'"],
  ["html: '<div style=\"font-size:22px;line-height:22px\">🚕</div>', iconSize: [22, 22], iconAnchor: [11, 11]", "html: avatarPin(null, null, '#FA8125', 30, '🚕'), iconSize: [30, 30], iconAnchor: [15, 15]"],
  ["      meRef.current = L.circleMarker(ll, { radius: 10, color: '#fff', weight: 3, fillColor: '#2B4521', fillOpacity: 1 }).addTo(mapRef.current)",
   `      let myName = ''
      try { myName = JSON.parse(localStorage.getItem('sharm_customer') || 'null')?.name || '' } catch {}
      meRef.current = L.marker(ll, { interactive: false, zIndexOffset: 1000, icon: L.divIcon({ className: '', html: avatarPin(myName, null, '#2B4521', 38, '🙂'), iconSize: [38, 38], iconAnchor: [19, 19] }) }).addTo(mapRef.current)`],
])

patch('components/sharm/RideSheet.tsx', [
  ["import TrackMap from './TrackMap'", "import TrackMap from './TrackMap'\nimport { Avatar } from './Avatar'"],
  ["<div className=\"font-bold\">{t('driver')}: {pick(ride.driver.name, lang)}</div>", "<div className=\"flex items-center gap-2 font-bold\"><Avatar name={pick(ride.driver.name, lang)} path={ride.driver.avatar} size={40} />{t('driver')}: {pick(ride.driver.name, lang)}</div>"],
])

patch('components/sharm/MartClient.tsx', [
  ["import TrackMap from './TrackMap'", "import TrackMap from './TrackMap'\nimport { Avatar } from './Avatar'"],
  ["{order.ride.driver && <div className=\"mt-1 text-sm\">", "{order.ride.driver && <div className=\"mt-2\"><Avatar name={pick(order.ride.driver.name, lang)} path={order.ride.driver.avatar} size={40} /></div>}\n                {order.ride.driver && <div className=\"mt-1 text-sm\">"],
])

// live test: the tracking-app steps go away, an avatar step comes in
patch('e2e_live.mjs', [
  [/  \/\/ background tracking app \(OwnTracks[\s\S]*?(?=  \/\/ the early ride: accept now)/,
`  // driver avatar: uploaded by the driver, public, shown to the customer
  const av = \`\${driverId}/avatar-\${stamp}.png\`
  const avUp = await driver.storage.from('avatars').upload(av, PNG, { upsert: true, contentType: 'image/png' })
  const avSet = await call(driver, 'sharm_set_avatar', { p_provider: driverId, p_path: av })
  const avPub = await fetch(\`\${URL_}/storage/v1/object/public/avatars/\${av}\`)
  const avForeign = await driver.storage.from('avatars').upload(\`00000000-0000-0000-0000-000000000000/a-\${stamp}.png\`, PNG, { contentType: 'image/png' })
  ok('driver uploads an avatar that customers can see, only into his own folder', !avUp.error && !avSet.err && avPub.status === 200 && !!avForeign.error, \`\${avUp.error?.message || 'uploaded'}, public \${avPub.status}, foreign \${avForeign.error ? 'refused' : 'UPLOADED'}\`)
  const gone = await fetch('https://www.madmonacairo.com/api/loc?k=x&lat=1&lon=1')
  ok('the outside tracking-app endpoint is gone', gone.status === 404, 'status ' + gone.status)

`],
  ["Number(rv?.driver?.lat) === 27.95,", "Number(rv?.driver?.lat) === 27.92 && rv?.driver?.avatar === av,"],
  ["Number(t2?.ride?.driver?.lat) === 27.95", "Number(t2?.ride?.driver?.lat) === 27.92"],
  ["    if (data?.length) await admin.storage.from('provider-docs').remove(data.map((f) => `${id}/${f.name}`))",
   "    if (data?.length) await admin.storage.from('provider-docs').remove(data.map((f) => `${id}/${f.name}`))\n    const av2 = await admin.storage.from('avatars').list(id)\n    if (av2.data?.length) await admin.storage.from('avatars').remove(av2.data.map((f) => `${id}/${f.name}`))"],
], 'E:/madmona-app/sharm/data/')
console.log('all anchors ok:', ok)
