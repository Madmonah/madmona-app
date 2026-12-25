// One-off patch script (kept for the record): trips and restaurant/cafe bookings on the same listing engine
// (priced per person, one day), hotel-only stays, and their pages. Also extends the live rentals test.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const ROOT = 'E:/madmona-app/'
let ok = true
function patch(file, pairs) {
  let s = readFileSync(ROOT + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b, all] of pairs) {
    if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, ':', a.slice(0, 90)); continue }
    s = all ? s.split(a).join(b) : s.replace(a, () => b)
  }
  writeFileSync(ROOT + file, s)
}
const NA = `<main className="flex min-h-dvh items-center justify-center p-8 text-center">الصفحة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>`
for (const [dir, type, title] of [['trips', 'trip', 'رحلات وسهرات — مضمونة شرم الشيخ'], ['food', 'table', 'مطاعم وكافيهات — مضمونة شرم الشيخ']]) {
  mkdirSync(ROOT + 'src/app/' + dir, { recursive: true })
  writeFileSync(ROOT + 'src/app/' + dir + '/page.tsx', `import RentalsClient from '@/components/sharm/RentalsClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: '${title}' }

export default async function Page() {
  const boot = await getBoot()
  if (!boot) return ${NA}
  return <RentalsClient boot={boot} type="${type}" />
}
`)
}
const C = 'src/components/sharm/'
patch(C + 'RentalsClient.tsx', [
  ["import { BedDouble, Users, MapPin, X, Phone, CarFront, Settings2, UserRound, Plus } from 'lucide-react'", "import { BedDouble, Users, MapPin, X, Phone, CarFront, Settings2, UserRound, Plus, Ship, UtensilsCrossed } from 'lucide-react'"],
  ["{ boot: Boot; type: 'stay' | 'car' }) {", "{ boot: Boot; type: 'stay' | 'car' | 'trip' | 'table' }) {"],
  ["  const unit = type === 'stay' ? t('per_night') : t('per_day')", "  // الرحلات والمطاعم: يوم واحد والسعر للفرد\n  const perHead = type === 'trip' || type === 'table'\n  const TT = ({ stay: ['stays_title', 'stays_sub', 'host'], car: ['cars_title', 'cars_sub', 'car_rental'], trip: ['trips_title', 'trips_sub', 'trip_operator'], table: ['food_title', 'food_sub', 'restaurant'] } as const)[type]\n  const unit = perHead ? t('per_person') : type === 'stay' ? t('per_night') : t('per_day')"],
  ["    const a = new Date(form.from).getTime(), b = new Date(form.to).getTime()\n    if (!a || !b) return 0", "    if (perHead) return Math.max(Number(form.guests) || 1, 1)\n    const a = new Date(form.from).getTime(), b = new Date(form.to).getTime()\n    if (!a || !b) return 0"],
  ["  }, [form.from, form.to, type])", "  }, [form.from, form.to, form.guests, type, perHead])"],
  ["p_from: form.from, p_to: form.to,", "p_from: form.from, p_to: perHead ? form.from : form.to,"],
  ["title={t(type === 'stay' ? 'stays_title' : 'cars_title')}", "title={t(TT[0])}"],
  ["{t(type === 'stay' ? 'stays_title' : 'cars_title')}</h1>", "{t(TT[0])}</h1>"],
  ["{t(type === 'stay' ? 'stays_sub' : 'cars_sub')}", "{t(TT[1])}"],
  ["`/join?kind=${type === 'stay' ? 'host' : 'car_rental'}`", "`/join?kind=${TT[2]}`"],
  ["  const Empty = type === 'stay' ? BedDouble : CarFront", "  const Empty = type === 'stay' ? BedDouble : type === 'car' ? CarFront : type === 'trip' ? Ship : UtensilsCrossed"],
  [`<label className="text-xs font-semibold text-[#55605A]">{t('date_from')}<input`, `<label className={(perHead ? 'col-span-2 ' : '') + 'text-xs font-semibold text-[#55605A]'}>{perHead ? t('date_day') : t('date_from')}<input`],
  [`<label className="text-xs font-semibold text-[#55605A]">{t('date_to')}<input`, `<label className={(perHead ? 'hidden ' : '') + 'text-xs font-semibold text-[#55605A]'}>{t('date_to')}<input`],
  ["{type === 'stay' && <label className=\"text-xs font-semibold text-[#55605A]\">{t('guests')}", "{type !== 'car' && <label className=\"text-xs font-semibold text-[#55605A]\">{t('guests')}"],
])
patch(C + 'HostClient.tsx', [
  ["const KINDS = ['host', 'broker', 'travel_agency', 'car_rental']", "const KINDS = ['host', 'broker', 'travel_agency', 'car_rental', 'trip_operator', 'restaurant', 'cafe']"],
  ["const STAY = [['chalet', 'شاليه'], ['hotel_room', 'غرفة فندقية'],", "const TRIP = [['sea', 'رحلة بحرية'], ['safari', 'سفاري'], ['diving', 'غطس وسنوركلينج'], ['night', 'سهرة وعرض'], ['city', 'جولة ومزارات']]\nconst TABLE = [['set_menu', 'عرض وجبة'], ['table', 'حجز ترابيزة']]\nconst STAY = [['hotel_room', 'غرفة فندقية'], ['chalet', 'شاليه فندقي'],"],
  ["  const car = acc?.kind === 'car_rental'\n", "  const car = acc?.kind === 'car_rental'\n  const trip = acc?.kind === 'trip_operator'\n  const table = acc?.kind === 'restaurant' || acc?.kind === 'cafe'\n  const head = trip || table   // السعر للفرد ويوم واحد\n"],
  ["          specs: car ? {", "          specs: head ? {} : car ? {"],
  ["{agency ? 'شركة سياحة' : car ? 'تأجير عربيات' : acc?.kind === 'broker'", "{agency ? 'شركة سياحة' : car ? 'تأجير عربيات' : trip ? 'منظم رحلات' : table ? 'مطعم / كافيه' : acc?.kind === 'broker'"],
  ["agency ? 'عروضي على الفنادق' : car ? 'عربياتي' : 'وحداتي'", "agency ? 'عروضي على الفنادق' : car ? 'عربياتي' : trip ? 'رحلاتي' : table ? 'عروضي' : 'وحداتي'"],
  ["{agency ? 'ضيف عرض على فندق' : car ? 'ضيف عربية' : 'ضيف شاليه أو غرفة'}", "{agency ? 'ضيف عرض على فندق' : car ? 'ضيف عربية' : trip ? 'ضيف رحلة أو سهرة' : table ? 'ضيف عرض أو حجز ترابيزة' : 'ضيف غرفة أو وحدة فندقية'}"],
  ["<div>{b.units} {b.service === 'car_rental' ? 'يوم' : 'ليلة'}{b.service !== 'car_rental' ? ` · ${b.guests} أفراد` : ''} · الإجمالي", "<div>{b.service === 'trips' || b.service === 'food' ? `${b.guests} أفراد` : `${b.units} ${b.service === 'car_rental' ? 'يوم' : `ليلة · ${b.guests} أفراد`}`} · الإجمالي"],
  ["<span className=\"text-xs font-semibold text-[#55605A]\">/ {car ? 'يوم' : 'ليلة'}</span>", "<span className=\"text-xs font-semibold text-[#55605A]\">/ {head ? 'فرد' : car ? 'يوم' : 'ليلة'}</span>"],
  ["{(car ? CAR : STAY).map(", "{(car ? CAR : trip ? TRIP : table ? TABLE : STAY).map("],
  ["          {!car && (\n            <div>", "          {!car && !head && (\n            <div>"],
  ["{agency ? 'الفندق' : 'جوه فندق أو منتجع؟ (اختياري)'}", "{agency ? 'الفندق' : 'الفندق أو المنتجع (لازم، من القايمة)'}"],
  ["{agency ? 'سعر الليلة قبل الخصم' : car ? 'سعر اليوم' : 'سعر الليلة'}", "{agency ? 'سعر الليلة قبل الخصم' : head ? 'سعر الفرد' : car ? 'سعر اليوم' : 'سعر الليلة'}"],
  ["              <div className=\"grid grid-cols-3 gap-2.5\">", "              <div className={head ? 'hidden' : 'grid grid-cols-3 gap-2.5'}>"],
  ["placeholder={car ? 'مثال: هيونداي إلنترا 2023' : 'مثال: شاليه غرفتين على البحر في نبق'}", "placeholder={car ? 'مثال: هيونداي إلنترا 2023' : trip ? 'مثال: رحلة رأس محمد باليخت مع الغدا' : table ? 'مثال: عشا سمك لفردين على البحر' : 'مثال: غرفة دبل بإطلالة بحر'}"],
])

// live test: new button text, a unit without a hotel is refused, and a trip and a restaurant offer are booked per person
let s = readFileSync(ROOT + 'sharm/data/e2e_rentals.mjs', 'utf8')
const a = "  // ── travel agency offer on a hotel, and the indicative price ──"
if (!s.includes(a) || s.includes('trip_operator')) console.log('test anchor missing or already patched')
else {
  s = s.replace("getByRole('button', { name: 'ضيف شاليه أو غرفة' })", "getByRole('button', { name: 'ضيف غرفة أو وحدة فندقية' })")
  s = s.replace(a, () => `  // ── hotel units only; trips and restaurants on the same system ──
  const noHotel = await call(api, 'sharm_listing_save', { p_provider: host.data, p_id: null, p_data: { subtype: 'chalet', title: 'No hotel unit', price: 50 } })
  ok('a unit that is not inside a hotel or resort is refused', (noHotel.err || '').includes('hotel_required'), noHotel.err || 'SAVED')
  const tripAcc = await call(api, 'sharm_signup', { p_kind: 'trip_operator', p_data: { name_ar: 'رحلات تجربة', name_en: 'E2E Trips', phone: '+201000055507' } })
  const restAcc = await call(api, 'sharm_signup', { p_kind: 'restaurant', p_data: { name_ar: 'مطعم تجربة', name_en: 'E2E Restaurant', phone: '+201000055508' } })
  mine.push(tripAcc.data, restAcc.data)
  const tripL = await call(api, 'sharm_listing_save', { p_provider: tripAcc.data, p_id: null, p_data: { subtype: 'sea', title: 'Ras Mohammed boat trip ' + String(stamp).slice(-4), price: 35, currency: 'USD', photos: [] } })
  const menuL = await call(api, 'sharm_listing_save', { p_provider: restAcc.data, p_id: null, p_data: { subtype: 'set_menu', title: 'Seafood dinner ' + String(stamp).slice(-4), price: 600, currency: 'EGP', photos: [] } })
  await v.goto(BASE + '/trips', { waitUntil: 'networkidle' })
  ok('a trip added by an operator shows on the trips page', !tripL.err && await v.locator('[data-listing]', { hasText: 'Ras Mohammed boat trip ' + String(stamp).slice(-4) }).count() === 1, tripAcc.err || tripL.err || '')
  await v.screenshot({ path: SHOTS + 'r9-trips.png', fullPage: true })
  await v.goto(BASE + '/food', { waitUntil: 'networkidle' })
  ok('a set menu added by a restaurant shows on the restaurants page', !menuL.err && await v.locator('[data-listing]', { hasText: 'Seafood dinner ' + String(stamp).slice(-4) }).count() === 1, restAcc.err || menuL.err || '')
  const tripBook = await call(guest, 'sharm_rent', { p_listing: tripL.data, p_offer: null, p_name: 'Иван Тест', p_phone: CUST, p_from: d(2), p_to: d(2), p_guests: 3, p_notes: null, p_lang: 'ru' })
  ok('a trip for three people at 35 USD each totals 105', Number(tripBook.data?.total) === 105 && tripBook.data?.service === 'trips', JSON.stringify(tripBook.data?.total || tripBook.err))
  const menuBook = await call(guest, 'sharm_rent', { p_listing: menuL.data, p_offer: null, p_name: 'Иван Тест', p_phone: CUST, p_from: d(2), p_to: d(2), p_guests: 2, p_notes: null, p_lang: 'ru' })
  ok('a table for two at 600 EGP each totals 1200', Number(menuBook.data?.total) === 1200 && menuBook.data?.service === 'food', JSON.stringify(menuBook.data?.total || menuBook.err))
  const meta2 = (await call(guest, 'sharm_signup_meta')).data || []
  ok('every kind of provider now has a working dashboard', meta2.every((m) => !!m.dashboard), meta2.filter((m) => !m.dashboard).map((m) => m.code).join(','))

${a}`)
  writeFileSync(ROOT + 'sharm/data/e2e_rentals.mjs', s); console.log('test patched')
}
console.log('all anchors ok:', ok)
