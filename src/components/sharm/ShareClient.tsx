'use client'

// «شير واكسب»: أي حد يكتب اسمه ورقمه ياخد كود، لينك وQR يشيّرهم. اللي ييجي من اللينك بيتسجل عليه،
// وهو ياخد نسبة من عمولة مضمونة عليهم لمدة محددة (النسبة والمدة من إعدادات الأدمن).
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Share2, Copy, Download } from 'lucide-react'
import { sharmDb, type Boot } from '@/lib/sharm'
import { useLang } from './useLang'
import PageShell from './PageShell'
import { deviceId } from './ref'

const INPUT = 'h-12 w-full rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none'
const SAVED = 'sharm_referrer'
const num = (v: any) => Number(v || 0).toFixed(2).replace(/\.00$/, '')
const sym = (c: string) => (c === 'USD' ? '$' : 'EGP')

export default function ShareClient({ boot, percent, days }: { boot: Boot; percent: number; days: number }) {
  const { lang, setLang, t } = useLang(boot)
  const [form, setForm] = useState({ name: '', phone: '' })
  const [me, setMe] = useState<{ code: string; phone: string } | null>(null)
  const [stats, setStats] = useState<any>(null)
  const [qr, setQr] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)
  const link = me ? `${typeof window !== 'undefined' ? window.location.origin : ''}/?r=${me.code}` : ''

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(SAVED) || 'null')
      if (s?.code && s?.phone) setMe(s)
      else {
        const c = JSON.parse(localStorage.getItem('sharm_customer') || 'null')
        if (c) setForm({ name: c.name || '', phone: c.phone || '' })
      }
    } catch {}
  }, [])

  useEffect(() => {
    if (!me) return
    QRCode.toDataURL(link, { width: 640, margin: 2, color: { dark: '#2B4521', light: '#FFFFFF' } }).then(setQr).catch(() => {})
    sharmDb.rpc('sharm_referrer_stats', { p_code: me.code, p_phone: me.phone }).then(({ data }) => setStats(data))
  }, [me?.code])

  const make = async () => {
    setBusy(true); setErr('')
    const { data, error } = await sharmDb.rpc('sharm_referrer_join', { p_name: form.name, p_phone: form.phone, p_device: deviceId() || null })
    setBusy(false)
    if (error) { setErr(error.message.includes('phone_invalid') ? t('err_phone') : t('fill_required')); return }
    const mine = { code: (data as any).code, phone: form.phone }
    fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'admin' }) }).catch(() => {})
    try { localStorage.setItem(SAVED, JSON.stringify(mine)) } catch {}
    setMe(mine)
  }
  const send = async () => {
    const text = `${t('share_msg')}\n${link}`
    try { if (navigator.share) { await navigator.share({ title: t('brand'), text, url: link }); return } } catch { return }
    copy()
  }
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch {} }
  const sum = (status: string) => (stats?.totals || []).filter((x: any) => x.status === status).map((x: any) => `${num(x.amount)} ${sym(x.currency)}`).join(' + ') || '0'

  return (
    <PageShell boot={boot} lang={lang} setLang={setLang} t={t} title={t('share_cta')} active="/share">
      <section className="rounded-3xl bg-[#2B4521] p-5 text-white">
        <h1 className="text-[22px] font-bold leading-8">{t('share_title')}</h1>
        <p className="mt-2 text-sm leading-7 text-[#DCE6D6]">{(percent === 50 ? t('share_half') : t('share_how')).replace('{p}', String(percent)).replace('{d}', String(days))} {t('share_device_note')}</p>
      </section>

      {!me && (
        <section className="flex flex-col gap-2.5 rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]">
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('your_name')} aria-label={t('your_name')} autoComplete="name" className={INPUT} />
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder={t('your_phone')} aria-label={t('your_phone')} inputMode="tel" autoComplete="tel" dir="ltr" className={INPUT} />
          {err && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{err}</p>}
          <button onClick={make} disabled={busy || !form.name.trim() || !form.phone.trim()} className="h-14 rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A] disabled:bg-[#D8D9D2] disabled:text-[#3F4A43]">{busy ? t('sending') : t('share_make')}</button>
        </section>
      )}

      {me && (
        <>
          <section className="flex flex-col items-center gap-3 rounded-2xl bg-white p-5 shadow-[0_1px_6px_rgba(22,32,26,.08)]">
            {qr ? <img src={qr} alt="QR" width={240} height={240} className="h-60 w-60 rounded-2xl" /> : <div className="h-60 w-60 animate-pulse rounded-2xl bg-[#F1F2EE]" />}
            <div className="text-2xl font-bold tracking-[.2em] text-[#2B4521]" dir="ltr">{me.code}</div>
            <div className="w-full break-all rounded-xl bg-[#F6F5F0] px-3 py-2 text-center text-xs text-[#3F4A43]" dir="ltr">{link}</div>
            <button onClick={send} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A]"><Share2 size={20} aria-hidden />{t('share_send')}</button>
            <div className="grid w-full grid-cols-2 gap-2">
              <button onClick={copy} className="flex h-12 items-center justify-center gap-2 rounded-xl border border-[#2B4521] text-sm font-bold text-[#2B4521]"><Copy size={16} aria-hidden />{copied ? t('copied') : t('copy_link')}</button>
              <a href={qr || '#'} download={`madmona-${me.code}.png`} className="flex h-12 items-center justify-center gap-2 rounded-xl border border-[#2B4521] text-sm font-bold text-[#2B4521]"><Download size={16} aria-hidden />{t('save_qr')}</a>
            </div>
          </section>
          {stats && (
            <section className="divide-y divide-[#E4E7E2] rounded-2xl bg-white px-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]">
              {([['share_devices', String(Number(stats.devices || 0))], ['share_people', String(Number(stats.providers) + Number(stats.customers))], ['share_pending', sum('pending')], ['share_due', sum('due')], ['share_paid', sum('paid')]] as const).map(([k, v]) => (
                <div key={k} data-k={k} className="flex items-center justify-between gap-3 py-3 text-sm"><span>{t(k)}</span><span className="whitespace-nowrap text-base font-bold" dir="ltr">{v}</span></div>
              ))}
            </section>
          )}
        </>
      )}
    </PageShell>
  )
}
