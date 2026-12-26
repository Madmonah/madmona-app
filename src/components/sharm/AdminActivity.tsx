'use client'

// متابعة الأدمن: الترافيك (مين موجود دلوقتي، زوار النهارده والأسبوع والشهر، أكتر الصفحات والمصادر واللغات)،
// وسجل الحركة (أي حد اتضاف، أي طلب أو مشوار أو حجز وأي تغيير في حالته)، وإشعار على الموبايل بكل حركة.
// الصفحة بتتحدّث لوحدها كل 20 ثانية وبترن جرس لو فيه حركة جديدة وهي مفتوحة.
import { useCallback, useEffect, useRef, useState } from 'react'
import { BellRing, Bell, Users, Eye, Radio, UserPlus, ShoppingBag, CarFront, CalendarDays, Gift, Tag } from 'lucide-react'
import { sharmAuth as db } from '@/lib/sharmAuth'
import { keyBytes, ringBell } from './Alerts'

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ''
const CARD = 'rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]'
const ICON: Record<string, any> = { provider: UserPlus, customer: Users, referrer: Gift, listing: Tag, order: ShoppingBag, ride: CarFront, rental: CalendarDays }
const PAGE: Record<string, string> = { '/': 'الرئيسية', '/map': 'الخريطة', '/mart': 'السوبرماركت', '/pharmacy': 'الصيدلية', '/stays': 'الغرف الفندقية', '/cars': 'إيجار العربيات', '/trips': 'الرحلات', '/food': 'المطاعم', '/orders': 'طلباتي', '/guide': 'دليل السائح', '/join': 'تسجيل مقدم خدمة', '/share': 'شير واكسب', '/install': 'تنزيل التطبيق', '/place': 'صفحات الأماكن', '/driver': 'لوحة السواق', '/store': 'لوحة المحل', '/host': 'لوحة الإيجارات' }
const SRC: Record<string, string> = { direct: 'دخول مباشر', 'share-link': 'لينك شير واكسب' }
const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  return m < 1 ? 'دلوقتي' : m < 60 ? `من ${m} د` : m < 1440 ? `من ${Math.floor(m / 60)} س` : `من ${Math.floor(m / 1440)} يوم`
}

export default function AdminActivity() {
  const [tr, setTr] = useState<any>(null)
  const [ev, setEv] = useState<any[] | null>(null)
  const [push, setPush] = useState<'loading' | 'unsupported' | 'off' | 'on' | 'denied'>('loading')
  const [busy, setBusy] = useState(false)
  const [fresh, setFresh] = useState(0)
  const top = useRef<number | null>(null)

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([db.rpc('sharm_admin_traffic'), db.rpc('sharm_admin_activity', { p_limit: 40 })])
    if (!a.error) setTr(a.data)
    if (!b.error) {
      const list = (b.data as any[]) || []
      const max = list[0]?.id ?? 0
      if (top.current !== null && max > top.current) { setFresh(list.filter((x) => x.id > (top.current as number)).length); ringBell() }
      top.current = max
      setEv(list)
    }
  }, [])

  const save = async (sub: PushSubscription) => {
    const j = sub.toJSON() as any
    return db.rpc('sharm_admin_push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth })
  }
  useEffect(() => {
    load()
    const iv = setInterval(load, 20000)
    if (!VAPID || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) setPush('unsupported')
    else if (Notification.permission === 'denied') setPush('denied')
    else navigator.serviceWorker.getRegistration('/sw.js').then(async (reg) => {
      const sub = reg ? await reg.pushManager.getSubscription() : null
      if (sub && Notification.permission === 'granted') { await save(sub); setPush('on') } else setPush('off')
    }).catch(() => setPush('off'))
    return () => clearInterval(iv)
  }, [load]) // eslint-disable-line react-hooks/exhaustive-deps

  const enable = async () => {
    setBusy(true)
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') { setPush(perm === 'denied' ? 'denied' : 'off'); return }
      const reg = await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }))
      const r = await save(sub)
      setPush(r.error ? 'off' : 'on')
      ringBell()
    } catch { setPush('off') } finally { setBusy(false) }
  }

  const tile = (Icon: any, label: string, big: any, small?: string, live?: boolean) => (
    <div className="rounded-2xl bg-[#F6F5F0] p-3">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#55605A]">{live ? <span className="h-2 w-2 animate-pulse rounded-full bg-[#FA8125]" aria-hidden /> : <Icon size={14} aria-hidden />}{label}</div>
      <div className="mt-1 text-2xl font-bold leading-7">{big ?? '—'}</div>
      {small && <div className="text-xs text-[#55605A]">{small}</div>}
    </div>
  )
  const maxDay = Math.max(1, ...((tr?.days || []).map((d: any) => Number(d.v))))
  const rows = (title: string, list: any[], name: (x: any) => string) => (
    <div>
      <h3 className="mb-1 text-xs font-bold text-[#3F4A43]">{title}</h3>
      {list.length === 0 && <p className="text-xs text-[#55605A]">لسه مفيش بيانات.</p>}
      {list.map((x, i) => (
        <div key={i} className="flex items-center justify-between gap-3 border-b border-[#EEF0EC] py-1.5 text-sm last:border-0">
          <span className="min-w-0 truncate" dir="auto">{name(x)}</span>
          <span className="shrink-0 font-bold">{x.visitors}{x.views != null && <span className="font-normal text-[#55605A]"> · {x.views} مشاهدة</span>}</span>
        </div>
      ))}
    </div>
  )

  return (
    <>
      <section data-admin-traffic className={CARD}>
        <h2 className="text-base font-bold">الترافيك</h2>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {tile(Radio, 'موجودين دلوقتي', tr?.online, 'آخر 5 دقايق', true)}
          {tile(Users, 'زوار النهارده', tr?.today?.visitors, tr ? `${tr.today.views} مشاهدة · امبارح ${tr.yesterday.visitors}` : '')}
          {tile(Users, 'آخر 7 أيام', tr?.d7?.visitors, tr ? `${tr.d7.views} مشاهدة` : '')}
          {tile(Eye, 'آخر 30 يوم', tr?.d30?.visitors, tr ? `${tr.d30.views} مشاهدة` : '')}
        </div>
        {tr?.days && (
          <div className="mt-4">
            <h3 className="mb-1 text-xs font-bold text-[#3F4A43]">الزوار في آخر 14 يوم</h3>
            <div className="flex h-24 items-end gap-1" dir="ltr">
              {tr.days.map((d: any) => (
                <div key={d.d} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${d.d}: ${d.v} زائر، ${d.h} مشاهدة`}>
                  <span className="text-[10px] font-bold leading-3 text-[#3F4A43]">{d.v || ''}</span>
                  <span className="w-full rounded-t bg-[#2B4521]" style={{ height: `${Math.max(2, (Number(d.v) / maxDay) * 64)}px`, opacity: Number(d.v) ? 1 : 0.15 }} />
                  <span className="text-[9px] leading-3 text-[#6B746E]">{d.d.slice(0, 2)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {tr && (
          <div className="mt-4 flex flex-col gap-4">
            {rows('أكتر الصفحات (7 أيام)', tr.pages, (x) => PAGE[x.path] || x.path)}
            {rows('الناس جاية منين (7 أيام)', tr.sources, (x) => SRC[x.source] || x.source)}
            {rows('لغات الزوار (7 أيام)', tr.langs, (x) => x.lang)}
          </div>
        )}
      </section>

      <section data-admin-activity className={CARD}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">آخر الحركات</h2>
          {fresh > 0 && <button onClick={() => setFresh(0)} className="rounded-full bg-[#FA8125] px-3 text-xs font-bold leading-7 text-[#16201A]">{fresh} جديد · تمام</button>}
        </div>
        <div className="mt-2">
          {push === 'on' && <p data-admin-push="on" className="flex items-center gap-2 rounded-xl bg-[#E2EEDB] px-3.5 py-2.5 text-xs font-bold leading-5 text-[#2B4521]"><Bell size={16} className="shrink-0" aria-hidden />الإشعارات شغالة على الموبايل ده: أي حركة هتوصلك حتى والصفحة مقفولة.</p>}
          {push === 'off' && <button data-admin-push="off" onClick={enable} disabled={busy} className="flex min-h-[52px] w-full items-center gap-3 rounded-xl bg-[#FA8125] px-4 py-2 text-start text-sm font-bold leading-5 text-[#16201A] disabled:opacity-60"><BellRing size={22} className="shrink-0" aria-hidden />فعّل إشعارات الأدمن على الموبايل ده</button>}
          {push === 'denied' && <p data-admin-push="denied" className="rounded-xl bg-[#FDE7D3] px-3.5 py-2.5 text-xs font-bold leading-5 text-[#7A3A05]">الإشعارات مقفولة من إعدادات المتصفح. افتحها للموقع ده عشان توصلك الحركات.</p>}
          {push === 'unsupported' && <p data-admin-push="unsupported" className="rounded-xl bg-[#EEEDE6] px-3.5 py-2.5 text-xs leading-5 text-[#3F4A43]">المتصفح ده مش بيدعم الإشعارات. على الآيفون: ضيف الموقع للشاشة الرئيسية وافتحه من الأيقونة.</p>}
        </div>
        {ev === null && <div className="mt-3 h-16 animate-pulse rounded-xl bg-[#F6F5F0]" />}
        {ev?.length === 0 && <p className="mt-3 text-sm text-[#55605A]">لسه مفيش حركات. أي تسجيل أو طلب جديد هيظهر هنا.</p>}
        <ul className="mt-2 divide-y divide-[#EEF0EC]">
          {(ev || []).map((e) => {
            const Icon = ICON[String(e.kind).split('_')[0]] || Tag
            return (
              <li key={e.id} data-event={e.kind} className="flex items-start gap-3 py-2.5">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${String(e.kind).endsWith('_new') ? 'bg-[#FFE6CF] text-[#A84B06]' : 'bg-[#EEF3EA] text-[#2B4521]'}`}><Icon size={18} aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold leading-5">{e.title}</span>
                  {e.body && <span className="block truncate text-xs text-[#55605A]" dir="auto">{e.body}</span>}
                </span>
                <span className="shrink-0 text-[11px] text-[#6B746E]">{ago(e.at)}</span>
              </li>
            )
          })}
        </ul>
      </section>
    </>
  )
}
