// تحميل مكتبة الخرائط Leaflet مرة واحدة للصفحة (خريطة المدينة، خريطة الرئيسية، وخريطة تتبّع السواق).
export function loadLeaflet(): Promise<any> {
  return new Promise((resolve, reject) => {
    const w = window as any
    if (w.L) return resolve(w.L)
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link')
      link.id = 'leaflet-css'; link.rel = 'stylesheet'; link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      document.head.appendChild(link)
    }
    const old = document.getElementById('leaflet-js') as HTMLScriptElement | null
    if (old) { old.addEventListener('load', () => resolve(w.L)); old.addEventListener('error', reject); return }
    const s = document.createElement('script')
    s.id = 'leaflet-js'
    s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    s.onload = () => resolve(w.L)
    s.onerror = reject
    document.body.appendChild(s)
  })
}
