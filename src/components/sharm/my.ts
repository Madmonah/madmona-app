// طلبات الزبون المحفوظة على موبايله: كل طلب أو مشوار أو حجز يعمله بنحفظ رقمه السري هنا،
// وصفحة «طلباتي» والشريط اللي فوق التنقل بيقروا منه. الزبون من غير حساب، فده اللي بيخليه يرجع لطلبه بعد ما يقفل الصفحة.
import { sharmDb } from '@/lib/sharm'

export type MyKind = 'order' | 'ride' | 'rental'
export type MyRef = { k: MyKind; id: string }
export type Activity = { orders: any[]; rides: any[]; rentals: any[] }

const KEY = 'sharm_my'
const OLD = ['stay', 'car', 'trip', 'table'].map((t) => `sharm_rentals_${t}`)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const ACTIVE: Record<MyKind, string[]> = {
  order: ['new', 'accepted', 'on_the_way', 'returning'],
  ride: ['searching', 'accepted', 'started', 'returning'],
  rental: ['new', 'accepted'],
}

export function myList(): MyRef[] {
  let list: MyRef[] = []
  try { list = JSON.parse(localStorage.getItem(KEY) || '[]') } catch {}
  // حجوزات اتعملت قبل ما «طلباتي» تتعمل كانت محفوظة لكل نوع لوحده
  for (const k of OLD) {
    try { for (const id of JSON.parse(localStorage.getItem(k) || '[]')) if (!list.some((x) => x.id === id)) list.push({ k: 'rental', id }) } catch {}
  }
  return list.filter((x) => x && UUID.test(x.id) && ['order', 'ride', 'rental'].includes(x.k))
}

export function remember(k: MyKind, id: string) {
  if (!UUID.test(id)) return
  try {
    const list = [{ k, id }, ...myList().filter((x) => x.id !== id)].slice(0, 40)
    localStorage.setItem(KEY, JSON.stringify(list))
    window.dispatchEvent(new Event('sharm-my'))
  } catch {}
}

export async function loadActivity(): Promise<Activity | null> {
  const list = myList()
  if (!list.length) return { orders: [], rides: [], rentals: [] }
  const ids = (k: MyKind) => list.filter((x) => x.k === k).map((x) => x.id)
  const { data, error } = await sharmDb.rpc('sharm_my_activity', { p_orders: ids('order'), p_rides: ids('ride'), p_rentals: ids('rental') })
  return error ? null : (data as Activity)
}

export const isActive = (k: MyKind, status: string) => ACTIVE[k].includes(status)

/** كل الشغال دلوقتي، الأحدث أولًا. */
export function activeOf(a: Activity | null): { k: MyKind; row: any }[] {
  if (!a) return []
  const all = [
    ...a.orders.map((row) => ({ k: 'order' as MyKind, row })),
    ...a.rides.map((row) => ({ k: 'ride' as MyKind, row })),
    ...a.rentals.map((row) => ({ k: 'rental' as MyKind, row })),
  ].filter((x) => isActive(x.k, x.row.status))
  return all.sort((x, y) => String(y.row.created_at).localeCompare(String(x.row.created_at)))
}

/** النص اللي بيوصف حالة أي طلب للزبون. */
export function statusText(k: MyKind, row: any, t: (k: string) => string): string {
  if (k === 'rental') return t('bs_' + row.status)
  if (k === 'ride') return t('rs_' + row.status)
  // طلب بتوصيل مضمونة: المحل قبل ولسه بندوّر على سواق
  if (row.ride && row.status === 'accepted' && row.ride.status === 'searching') return t('rs_searching')
  return t('st_' + row.status)
}
