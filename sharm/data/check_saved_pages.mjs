// Reads the two pages saved from the live site (_live_home.html, _live_admin.html) and reports what is on them.
import { readFileSync } from 'node:fs'
const h = readFileSync('E:/madmona-app/_live_home.html', 'utf8')
const a = readFileSync('E:/madmona-app/_live_admin.html', 'utf8')
console.log('home', {
  trendingTitle: h.includes('الأكتر زيارة دلوقتي'),
  trendingCards: (h.match(/href="\/map\?p=/g) || []).length,
  cardsWithPhoto: (h.match(/object-cover/g) || []).length,
  sharmEmblem: h.includes('SHARM EL SHEIKH'),
  h1: h.includes('عايز إيه في شرم؟'),
  softBadge: h.includes('افتتاح تجريبي'),
  openMapButton: h.includes('افتح خريطة المدينة'),
  services: ['مشوار', 'توصيلة للمحل', 'مطاعم', 'مارت', 'صيدلية', 'رحلات وسهرات'].filter((s) => h.includes(s)).length,
  corrupted: /[\u2500-\u257F]/.test(h),
})
console.log('admin', { title: a.includes('لوحة أدمن مضمونة'), corrupted: /[\u2500-\u257F]/.test(a) })
