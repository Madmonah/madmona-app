'use client'

// التسجيل الذاتي: مقدم الخدمة أو السواق يختار تخصصه، يدخل بجوجل، يملى نموذج تخصصه ويرفع مستنداته.
// التخصصات والخانات والمستندات كلها صفوف في القاعدة (sharm_signup_meta)، فالنموذج بيتبني منها.
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, Car, ShoppingBag, Pill, UtensilsCrossed, Coffee, Ship, Globe, Check, LocateFixed, Upload } from 'lucide-react'
import { pick, type Boot, type I18n } from '@/lib/sharm'
import { sharmAuth as db } from '@/lib/sharmAuth'
import { useLang } from './useLang'
import { captureRef, deviceId } from './ref'

type Field = { code: string; label: I18n; hint?: I18n; type: string; stage?: string; options?: { v: string; l: I18n }[]; required: boolean }
type Doc = { code: string; name: I18n; hint?: I18n; required: boolean; blocking: boolean; now?: boolean; status?: string }
type Kind = { code: string; name: I18n; blurb?: I18n; icon?: string; dashboard?: string; fields: Field[]; documents: Doc[] }

const ICONS: Record<string, any> = { car: Car, bag: ShoppingBag, pill: Pill, food: UtensilsCrossed, cup: Coffee, ship: Ship }
const INPUT = 'h-12 w-full rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none'
const CARD = 'rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]'

export default function JoinClient({ boot }: { boot: Boot }) {
  const { lang, setLang, t } = useLang(boot)
  const [email, setEmail] = useState<string | null | undefined>(undefined)
  const [kinds, setKinds] = useState<Kind[] | null>(null)
  const [apps, setApps] = useState<any[]>([])
  const [kind, setKind] = useState('')
  const [data, setData] = useState<Record<string, string>>({})
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [up, setUp] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    captureRef()
    setKind(new URLSearchParams(window.location.search).get('kind') || '')
    db.rpc('sharm_signup_meta').then(({ data }) => setKinds((data as Kind[]) || []))
    db.auth.getSession().then(({ data }) => setEmail(data.session?.user?.email ?? null))
    const { data: sub } = db.auth.onAuthStateChange((_e, s) => setEmail(s?.user?.email ?? null))
    return () => sub.subscription.unsubscribe()
  }, [])

  const loadApps = useCallback(async () => {
    const { data } = await db.rpc('sharm_my_applications')
    setApps((data as any[]) || [])
  }, [])
  useEffect(() => { if (email) loadApps(); else setApps([]) }, [email, loadApps])

  const k = kinds?.find((x) => x.code === kind)
  const app = apps.find((a) => a.kind === kind)
  const showForm = !!k && !!email && (!app || editing)

  useEffect(() => {
    if (app && editing) {
      const p: Record<string, string> = {}
      Object.entries(app.profile || {}).forEach(([key, v]) => { if (key !== 'lat' && key !== 'lng') p[key] = String(v ?? '') })
      setData(p)
      if (app.profile?.lat != null && app.profile?.lng != null) setLoc({ lat: Number(app.profile.lat), lng: Number(app.profile.lng) })
    }
  }, [editing, app?.id])

  const login = () => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/join${kind ? `?kind=${kind}` : ''}` } })
  const logout = async () => { await db.auth.signOut(); setApps([]) }
  const locate = () => navigator.geolocation?.getCurrentPosition((p) => setLoc({ lat: p.coords.latitude, lng: p.coords.longitude }), () => setErr(t('err_generic')), { enableHighAccuracy: true, timeout: 15000 })

  const submit = async () => {
    setBusy(true); setErr('')
    const { error } = await db.rpc('sharm_signup', { p_kind: kind, p_data: { ...data, ...(loc || {}), device: deviceId() || undefined } })
    setBusy(false)
    if (error) {
      const m = error.message || ''
      setErr(m.includes('missing_fields') || m.includes('name_required') ? t('fill_required') : m.includes('phone_invalid') ? t('err_phone') : t('err_generic'))
      return
    }
    fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'admin' }) }).catch(() => {})
    setEditing(false)
    await loadApps()
  }

  const upload = async (code: string, file: File | undefined) => {
    if (!file || !app) return
    setUp(code); setErr('')
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
    const path = `${app.id}/${code}-${Date.now()}.${ext}`
    const res = await db.storage.from('provider-docs').upload(path, file, { upsert: true, contentType: file.type || undefined })
    if (res.error) { setUp(''); setErr(t('err_generic')); return }
    const { error } = await db.rpc('sharm_signup_doc', { p_provider: app.id, p_code: code, p_path: path })
    setUp('')
    if (error) setErr(t('err_generic')); else loadApps()
  }

  const docLabel = (d: Doc) => (d.status === 'approved' ? t('doc_approved') : d.status === 'rejected' ? t('doc_rejected') : d.status === 'submitted' ? t('uploaded') : !d.required ? t('optional') : d.now ? t('doc_now') : d.blocking ? t('required') : t('later'))
  const docTone = (d: Doc) => (d.status === 'approved' || d.status === 'submitted' ? 'bg-[#E7EEE2] text-[#2B4521]' : d.status === 'rejected' ? 'bg-[#FBE3E3] text-[#8A1C1C]' : d.required && d.blocking ? 'bg-[#FDE7D3] text-[#7A3A05]' : 'bg-[#EEEDE6] text-[#3F4A43]')

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-[#F6F5F0] text-[#16201A]">
      <header className="flex items-center gap-3 bg-[#2B4521] px-3 py-2.5 text-white">
        {kind
          ? <button onClick={() => { setKind(''); setEditing(false); setErr('') }} aria-label={t('back')} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15"><ArrowRight size={20} className="ltr:rotate-180" aria-hidden /></button>
          : <Link href="/" aria-label={t('nav_home')}><img src="/madmona-logo.png" alt="" width={40} height={40} className="rounded-xl" /></Link>}
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-bold">{k ? pick(k.name, lang) : t('join_title')}</div>
          {boot.soft_opening && <span className="inline-block rounded-full bg-[#FA8125] px-2.5 text-[11px] font-bold leading-5 text-[#16201A]">{t('soft')}</span>}
        </div>
        <label className="flex h-10 items-center gap-1 rounded-xl bg-white px-2 text-[#16201A]">
          <Globe size={16} aria-hidden />
          <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)} className="max-w-[92px] bg-transparent text-sm font-semibold outline-none">
            {boot.languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </label>
      </header>

      <main className="flex flex-1 flex-col gap-3 p-4">
        {!kind && (
          <>
            <h1 className="text-xl font-bold">{t('join_sub')}</h1>
            {kinds === null && <div className="h-24 animate-pulse rounded-2xl bg-white" />}
            {kinds?.map((x) => {
              const Icon = ICONS[x.icon || ''] || ShoppingBag
              const mine = apps.find((a) => a.kind === x.code)
              return (
                <button key={x.code} onClick={() => { setKind(x.code); setData({}); setLoc(null); setErr('') }} className={`${CARD} flex items-center gap-3 text-start`}>
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F1F5EE] text-[#2B4521]"><Icon size={24} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold">{pick(x.name, lang)}</span>
                    <span className="block text-xs leading-5 text-[#55605A]">{pick(x.blurb, lang)}</span>
                  </span>
                  {mine && <span className={`rounded-full px-2.5 text-[11px] font-bold leading-6 ${mine.status === 'active' ? 'bg-[#E7EEE2] text-[#2B4521]' : 'bg-[#FDE7D3] text-[#7A3A05]'}`}>{mine.status === 'active' ? t('st_active') : t('st_pending')}</span>}
                </button>
              )
            })}
          </>
        )}

        {k && email === null && (
          <div className={`${CARD} flex flex-col gap-3 text-center`}>
            <p className="text-sm leading-6 text-[#55605A]">{t('sign_in_note')}</p>
            <button onClick={login} className="h-12 rounded-xl bg-[#2B4521] text-base font-bold text-white">{t('sign_in_google')}</button>
          </div>
        )}

        {showForm && k && (
          <>
            <div className={`${CARD} flex flex-col gap-3`}>
              <h2 className="text-sm font-bold text-[#3F4A43]">{t('your_data')}</h2>
              {k.fields.filter((f) => !!app || f.stage !== 'later').map((f) => (
                <label key={f.code} className="flex flex-col gap-1 text-xs text-[#55605A]">
                  <span>{pick(f.label, lang)}{f.required ? ' *' : ''}{f.hint ? ` · ${pick(f.hint, lang)}` : ''}</span>
                  {f.type === 'select' ? (
                    <select value={data[f.code] || ''} onChange={(e) => setData({ ...data, [f.code]: e.target.value })} className={INPUT}>
                      <option value="" />
                      {(f.options || []).map((o) => <option key={o.v} value={o.v}>{pick(o.l, lang)}</option>)}
                    </select>
                  ) : f.type === 'location' ? (
                    <button type="button" onClick={locate} className={`flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-bold ${loc ? 'bg-[#E7EEE2] text-[#2B4521]' : 'bg-[#2B4521] text-white'}`}>
                      {loc ? <Check size={18} aria-hidden /> : <LocateFixed size={18} aria-hidden />}{loc ? t('location_set') : t('use_location')}
                    </button>
                  ) : (
                    <input value={data[f.code] || ''} onChange={(e) => setData({ ...data, [f.code]: e.target.value })}
                      type={f.type === 'date' ? 'date' : 'text'} inputMode={f.type === 'phone' ? 'tel' : f.type === 'number' ? 'numeric' : undefined}
                      dir={f.type === 'phone' || f.type === 'number' || f.code === 'name_en' ? 'ltr' : undefined} className={INPUT} />
                  )}
                </label>
              ))}
            </div>
            {err && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{err}</p>}
            <button onClick={submit} disabled={busy} className="h-14 rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A] disabled:opacity-60">{busy ? t('sending') : t('send_application')}</button>
          </>
        )}

        {k && app && !editing && (
          <>
            <div className={`rounded-2xl p-4 text-center ${app.status === 'active' ? 'bg-[#2B4521] text-white' : 'bg-[#FDE7D3] text-[#7A3A05]'}`}>
              <div className="text-base font-bold">{pick(app.name, lang)}</div>
              <div className="mt-1 text-sm font-semibold">{app.status === 'active' ? t('account_ready') : t('under_review')}</div>
            </div>
            {app.dashboard && <Link href={app.dashboard} className="flex h-14 items-center justify-center rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A]">{t('open_dashboard')}</Link>}
            <div className={CARD}>
              <h2 className="text-sm font-bold text-[#3F4A43]">{t('documents')}</h2>
              <p className={`mb-2 mt-1 text-xs leading-5 ${app.docs_due ? 'font-bold text-[#8A1C1C]' : 'text-[#55605A]'}`}>{(app.docs_now > 0 ? t('docs_now_msg') : app.docs_due ? t('docs_due_msg') : t('docs_after')).replace('{n}', String(app.docs_after))}</p>
              <div className="divide-y divide-[#E4E7E2]">
                {(app.documents as Doc[]).map((d) => (
                  <div key={d.code} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold leading-5">{pick(d.name, lang)}</div>
                      <span className={`mt-1 inline-block rounded-full px-2.5 text-[11px] font-bold leading-5 ${docTone(d)}`}>{up === d.code ? t('uploading') : docLabel(d)}</span>
                    </div>
                    {d.status !== 'approved' && (
                      <label className="flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B4521] px-3.5 text-[13px] font-bold text-white">
                        <Upload size={16} aria-hidden />{t('upload')}
                        <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => { upload(d.code, e.target.files?.[0]); e.target.value = '' }} />
                      </label>
                    )}
                  </div>
                ))}
              </div>
            </div>
            {err && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{err}</p>}
            <button onClick={() => setEditing(true)} className="h-12 rounded-2xl border border-[#2B4521] text-sm font-bold text-[#2B4521]">{t('edit_data')}</button>
          </>
        )}

        {email && <button onClick={logout} className="mt-auto pt-2 text-center text-xs text-[#55605A] underline">{t('sign_out')} · <span dir="ltr">{email}</span></button>}
      </main>
    </div>
  )
}
