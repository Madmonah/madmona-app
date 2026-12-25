// Which free public road-routing services answer right now? (Used to draw the driver's route on our own map.)
const A = [34.33, 27.91], B = [34.35, 27.93]
const tests = {
  'router.project-osrm.org': `https://router.project-osrm.org/route/v1/driving/${A};${B}?overview=full&geometries=geojson`,
  'routing.openstreetmap.de': `https://routing.openstreetmap.de/routed-car/route/v1/driving/${A};${B}?overview=full&geometries=geojson`,
}
for (const [name, url] of Object.entries(tests)) {
  for (let i = 1; i <= 2; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'MadmonaSharm/0.1 (madmona@madmonacairo.com)' } })
      const j = await r.json()
      console.log(name, 'try', i, '-> status', r.status, 'code', j.code, 'km', (j.routes[0].distance / 1000).toFixed(2), 'min', (j.routes[0].duration / 60).toFixed(1), 'points', j.routes[0].geometry.coordinates.length, 'cors', r.headers.get('access-control-allow-origin'))
      break
    } catch (e) { console.log(name, 'try', i, 'FAILED', e.cause?.code || e.message) }
  }
}
