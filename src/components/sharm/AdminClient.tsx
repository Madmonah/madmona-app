'use client'

// لوحة الأدمن الجديدة — الدخول بحساب جوجل، والصلاحية بتتحدد من قايمة admin_emails في القاعدة.
// كل قراءة وكتابة بتعدّي على دوال sharm_admin_* اللي بتتأكد من الإيميل في القاعدة نفسها.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { pick, type I18n } from '@/lib/sharm'
import { sharmAuth as db } from '@/lib/sharmAuth'
import PlaceEditor from './PlaceEditor'
import CommissionPanel from './CommissionPanel'
import ReferralPanel from './ReferralPanel'
import AdminActivity from './AdminActivity'

const KINDS: Record<string, string> = { supermarket: 'سوبرماركت', pharmacy: 'صيدلية', restaurant: 'مطعم', cafe: 'كافيه', driver: 'سواق', trip_operator: 'منظم رحلات' }
const STATUSES: Record<string, string> = { pending: 'منتظر التفعيل', active: 'شغال', paused: 'موقوف مؤقتاً', blocked: 'محظور' }
const SERVICES: Record<string, string> = { mart: 'الماركت', pharmacy: 'الصيدلية' }
const CARD = 'rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]'
const INPUT = 'h-11 w-full rounded-xl border border-[#C9CFC6] bg-white px-3 text-[15px] outline-none'

export default function AdminClient() {
  const [email, setEmail] = useState<string | null | undefined>(undefined) // undefined = لسه بنحمّل
  const [ov, setOv] = useState<any>(null)
  const [denied, setDenied] = useState(false)
  const [err, setErr] = useState('')
  const [providers, setProviders] = useState<any[]>([])
  const [catalog, setCatalog] = useState<any[]>([])
  const [spots, setSpots] = useState<any[]>([])
  const [form, setForm] = useState({ kind: 'supermarket', ar: '', en: '', phone: '', place: '' })
  const [busy, setBusy] = useState(false)
  const [detail, setDetail] = useState<any>(null) // بيانات ومستندات مقدم خدمة مفتوح للمراجعة

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    if (q.get('error_description')) setErr(q.get('error_description') || '')
    db.auth.getSession().then(({ data }) => setEmail(data.session?.user?.email ?? null))
    const { data: sub } = db.auth.onAuthStateChange((_e, s) => setEmail(s?.user?.email ?? null))
    return () => sub.subscription.unsubscribe()
  }, [])

  const load = async () => {
    const o = await db.rpc('sharm_admin_overview')
    if (o.error) { setDenied(true); setOv(null); return }
    setDenied(false); setOv(o.data)
    const [p, c, pl] = await Promise.all([db.rpc('sharm_admin_providers'), db.rpc('sharm_admin_catalog'), db.rpc('sharm_places')])
    setProviders((p.data as any[]) || [])
    setCatalog((c.data as any[]) || [])
    setSpots(((pl.data as any[]) || []).filter((x) => x.c === 'supermarket' || x.c === 'pharmacy'))
  }
  useEffect(() => { if (email) load() }, [email])

  const login = () => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/admin` } })
  const logout = async () => { await db.auth.signOut(); setOv(null); setDenied(false) }

  const add = async () => {
    setBusy(true); setErr('')
    const r = await db.rpc('sharm_admin_add_provider', { p_kind: form.kind, p_name_ar: form.ar, p_name_en: form.en, p_phone: form.phone, p_place: form.place || null })
    setBusy(false)
    if (r.error) { setErr(r.error.message === 'name_required' ? 'اكتب الاسم بالعربي أو الإنجليزي.' : r.error.message); return }
    setForm({ kind: form.kind, ar: '', en: '', phone: '', place: '' })
    load()
  }
  const setStatus = async (id: string, status: string) => {
    const r = await db.rpc('sharm_admin_set_provider_status', { p_id: id, p_status: status })
    if (r.error) setErr(r.error.message); else load()
  }

  const openDetail = async (id: string) => {
    if (detail?.id === id) { setDetail(null); return }
    const r = await db.rpc('sharm_admin_provider', { p_id: id })
    if (r.error) setErr(r.error.message); else setDetail(r.data)
  }
  const viewDoc = async (path: string) => {
    const r = await db.storage.from('provider-docs').createSignedUrl(path, 300)
    if (r.error || !r.data?.signedUrl) setErr('ماقدرتش أفتح الملف.'); else window.open(r.data.signedUrl, '_blank', 'noopener')
  }
  const setDoc = async (docId: string, status: string, providerId: string) => {
    const r = await db.rpc('sharm_admin_set_doc', { p_doc: docId, p_status: status })
    if (r.error) { setErr(r.error.message); return }
    const d = await db.rpc('sharm_admin_provider', { p_id: providerId })
    if (!d.error) setDetail(d.data)
    load()
  }
  const fieldValue = (f: any, v: any) => (f.type === 'select' ? pick((f.options || []).find((o: any) => o.v === v)?.l, 'ar') || v : v)

  const setOwner = async (id: string, em: string) => {
    const r = await db.rpc('sharm_admin_set_owner', { p_id: id, p_email: em })
    if (r.error) setErr(r.error.message); else load()
  }

  const shell = (children: React.ReactNode) => (
    <div dir="rtl" lang="ar" className="min-h-dvh bg-[#F6F5F0] text-[#16201A]">
      <header className="flex items-center gap-3 bg-[#2B4521] px-4 py-3 text-white">
        <Link href="/"><img src="/madmona-logo.png" alt="" width={40} height={40} className="rounded-xl" /></Link>
        <div className="flex-1"><div className="text-base font-bold">لوحة أدمن مضمونة</div><div className="text-xs text-[#DCE6D6]">شرم الشيخ · افتتاح تجريبي</div></div>
        {email && <button onClick={logout} className="h-10 rounded-xl bg-white/15 px-3 text-sm font-semibold">خروج</button>}
      </header>
      <main className="mx-auto flex max-w-4xl flex-col gap-4 p-4">{children}</main>
    </div>
  )

  if (email === undefined) return shell(<p className="text-sm text-[#55605A]">بنحمّل...</p>)

  if (!email) return shell(
    <div className={`${CARD} mx-auto mt-10 flex w-full max-w-sm flex-col gap-3 text-center`}>
      <h1 className="text-xl font-bold">دخول الأدمن</h1>
      <p className="text-sm leading-6 text-[#55605A]">ادخل بحساب جوجل. الدخول مسموح للإيميلات المسجلة كأدمن بس.</p>
      <button onClick={login} className="h-12 rounded-xl bg-[#2B4521] text-base font-bold text-white">ادخل بحساب جوجل</button>
      {err && <p className="text-sm text-[#9A1B1B]">{err}</p>}
    </div>,
  )

  if (denied) return shell(
    <div className={`${CARD} mx-auto mt-10 flex w-full max-w-sm flex-col gap-3 text-center`}>
      <h1 className="text-xl font-bold">الإيميل ده مش أدمن</h1>
      <p className="break-all text-sm text-[#55605A]" dir="ltr">{email}</p>
      <p className="text-sm leading-6 text-[#55605A]">لو ده إيميلك الصح، لازم يتضاف لقايمة الأدمن في الإعدادات.</p>
      <button onClick={logout} className="h-11 rounded-xl border border-[#2B4521] font-bold text-[#2B4521]">جرّب إيميل تاني</button>
    </div>,
  )

  if (!ov) return shell(<p className="text-sm text-[#55605A]">بنحمّل البيانات...</p>)

  const stat = (label: string, value: any) => (
    <div className={CARD}><div className="text-xs text-[#55605A]">{label}</div><div className="mt-1 text-2xl font-bold">{value}</div></div>
  )
  const provCount = Object.values(ov.providers || {}).reduce((a: number, b: any) => a + Number(b), 0)

  return shell(
    <>
      <AdminActivity />

      <section>
        <h2 className="mb-2 text-sm font-bold text-[#3F4A43]">نظرة عامة</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stat('الأماكن على الخريطة', ov.places)}
          {stat('أصناف الماركت', ov.products?.mart ?? 0)}
          {stat('أصناف الصيدلية', ov.products?.pharmacy ?? 0)}
          {stat('مقدمو الخدمة', provCount)}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold text-[#3F4A43]">منتظر شغل</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {stat('طلبات جديدة', ov.pending.orders)}
          {stat('أوصاف للمراجعة', ov.pending.descriptions)}
          {stat('تقييمات للمراجعة', ov.pending.reviews)}
          {stat('صور وفيديو للمراجعة', ov.pending.media)}
          {stat('ترجمات في الطابور', ov.pending.translations)}
        </div>
      </section>

      <section className={CARD}>
        <h2 className="text-base font-bold">ضيف محل أو سواق</h2>
        <p className="mt-1 text-xs leading-5 text-[#55605A]">المحل بيتضاف «منتظر التفعيل». بعد التفعيل هيختار أصنافه من الكتالوج الجاهز ويكتب السعر بس.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-[#55605A]">النوع
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value, place: '' })} className={INPUT}>
              <option value="supermarket">سوبرماركت</option><option value="pharmacy">صيدلية</option><option value="driver">سواق</option>
            </select>
          </label>
          <label className="text-xs text-[#55605A]">التليفون
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" dir="ltr" className={INPUT} />
          </label>
          <label className="text-xs text-[#55605A]">الاسم بالعربي
            <input value={form.ar} onChange={(e) => setForm({ ...form, ar: e.target.value })} className={INPUT} />
          </label>
          <label className="text-xs text-[#55605A]">الاسم بالإنجليزي
            <input value={form.en} onChange={(e) => setForm({ ...form, en: e.target.value })} dir="ltr" className={INPUT} />
          </label>
          <label className="text-xs text-[#55605A] sm:col-span-2">اربطه بمكان موجود على الخريطة (اختياري)
            <select value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} className={INPUT}>
              <option value="">من غير ربط</option>
              {spots.filter((x) => x.c === form.kind).map((x) => <option key={x.id} value={x.id}>{pick(x.n as I18n, 'ar')}</option>)}
            </select>
          </label>
        </div>
        {err && <p className="mt-2 text-sm text-[#9A1B1B]">{err}</p>}
        <button onClick={add} disabled={busy} className="mt-3 h-12 w-full rounded-xl bg-[#FA8125] text-base font-bold text-[#16201A] disabled:opacity-60 sm:w-auto sm:px-8">{busy ? 'بيتحفظ...' : 'ضيف المحل'}</button>
      </section>

      <section className={CARD}>
        <h2 className="text-base font-bold">مقدمو الخدمة ({providers.length})</h2>
        <p className="mt-1 text-xs leading-5 text-[#55605A]">مقدم الخدمة والسواق بيسجّلوا نفسهم من <span dir="ltr">madmonacairo.com/join</span> وحسابهم بيشتغل فورًا من غير موافقة، والمستندات بتتطلب بعد 10 طلبات. تقدر توقف أي حساب من الحالة. صاحب المحل بيدخل من <span dir="ltr">/store</span> والسواق من <span dir="ltr">/driver</span>. وإنت كأدمن تقدر تفتح نفس الصفحة وتدير أي محل.</p>
        {providers.length === 0 && <p className="mt-2 text-sm text-[#55605A]">لسه مفيش ولا محل. ضيف أول سوبرماركت من فوق.</p>}
        <div className="mt-2 divide-y divide-[#E4E7E2]">
          {providers.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <div className="font-bold">{pick(p.name, 'ar')}</div>
                <div className="text-xs text-[#55605A]">{KINDS[p.kind] || p.kind}{p.phone ? ` · ${p.phone}` : ''}{p.place ? ` · على الخريطة: ${pick(p.place, 'ar')}` : ''} · {p.products} صنف</div>
              </div>
              <select value={p.status} onChange={(e) => setStatus(p.id, e.target.value)} aria-label="الحالة" className="h-11 rounded-xl border border-[#C9CFC6] bg-white px-2 text-sm font-semibold">
                {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <form onSubmit={(e) => { e.preventDefault(); setOwner(p.id, (e.currentTarget.elements.namedItem('em') as HTMLInputElement).value) }} className="flex w-full gap-2">
                <input name="em" defaultValue={p.owner_email || ''} placeholder="إيميل جوجل لصاحب المحل (بيه يدخل واجهة المحل)" dir="ltr" inputMode="email" className={INPUT} />
                <button className="h-11 shrink-0 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white">احفظ</button>
              </form>
              <button onClick={() => openDetail(p.id)} className="h-11 w-full rounded-xl border border-[#2B4521] text-sm font-bold text-[#2B4521]">
                البيانات والمستندات{p.self_signup ? ' · سجّل نفسه من التطبيق' : ''} · ناقص {p.docs_missing} أساسي · {p.docs_to_review} للمراجعة
              </button>
              {detail?.id === p.id && (
                <div className="w-full rounded-xl bg-[#F6F5F0] p-3 text-sm">
                  {detail.fields.filter((f: any) => f.type !== 'location' && detail.profile?.[f.code]).map((f: any) => (
                    <div key={f.code} className="flex justify-between gap-3 py-1"><span className="text-[#55605A]">{pick(f.label, 'ar')}</span><span className="text-end font-semibold">{String(fieldValue(f, detail.profile[f.code]))}</span></div>
                  ))}
                  {detail.profile?.lat != null && <a href={`https://www.google.com/maps?q=${detail.profile.lat},${detail.profile.lng}`} target="_blank" rel="noopener" className="font-bold text-[#2B4521] underline">الموقع على الخريطة</a>}
                  <div className="mt-2 divide-y divide-[#E4E7E2] border-t border-[#E4E7E2]">
                    {detail.documents.map((d: any) => (
                      <div key={d.code} className="flex flex-wrap items-center gap-2 py-2">
                        <span className="min-w-0 flex-1">{pick(d.name, 'ar')}{d.required ? (d.blocking ? ' (أساسي)' : ' (لاحقًا)') : ' (اختياري)'}</span>
                        <span className="text-xs font-bold">{({ missing: 'ما اترفعش', submitted: 'منتظر مراجعة', approved: 'مقبول', rejected: 'مرفوض' } as any)[d.status]}</span>
                        {d.path && <button onClick={() => viewDoc(d.path)} className="h-10 rounded-lg border border-[#C9CFC6] bg-white px-3 text-xs font-bold">عرض</button>}
                        {d.id && d.status !== 'approved' && <button onClick={() => setDoc(d.id, 'approved', p.id)} className="h-10 rounded-lg bg-[#2B4521] px-3 text-xs font-bold text-white">اقبل</button>}
                        {d.id && d.status !== 'rejected' && <button onClick={() => setDoc(d.id, 'rejected', p.id)} className="h-10 rounded-lg border border-[#C9CFC6] bg-white px-3 text-xs font-bold">ارفض</button>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <CommissionPanel />

      <ReferralPanel />

      <PlaceEditor />

      <section className={CARD}>
        <h2 className="text-base font-bold">الكتالوج الجاهز</h2>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          {Object.keys(SERVICES).map((svc) => (
            <div key={svc}>
              <h3 className="mb-1 text-sm font-bold text-[#2B4521]">{SERVICES[svc]}</h3>
              <ul className="divide-y divide-[#E4E7E2] text-sm">
                {catalog.filter((c) => c.service === svc).map((c, i) => (
                  <li key={i} className="flex justify-between py-2"><span>{pick(c.category, 'ar')}</span><span className="font-bold">{c.products}</span></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <p className="text-center text-xs text-[#55605A]">داخل بـ <span dir="ltr">{ov.email}</span></p>
    </>,
  )
}
