'use client'

// «التطبيق»: تثبيت مضمونة على الموبايل كتطبيق (من غير متجر)، فيفتح بشاشة كاملة من غير شريط المتصفح.
// أندرويد وكروم: زرار تثبيت مباشر. آيفون: خطوات «إضافة إلى الشاشة الرئيسية».
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Download, Check } from 'lucide-react'
import type { Boot } from '@/lib/sharm'
import { useLang } from './useLang'
import PageShell from './PageShell'

export default function InstallClient({ boot }: { boot: Boot }) {
  const { lang, setLang, t } = useLang(boot)
  const [prompt, setPrompt] = useState<any>(null)
  const [installed, setInstalled] = useState(false)
  const [ios, setIos] = useState(false)
  const [qr, setQr] = useState('')

  useEffect(() => {
    setInstalled(window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true)
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent))
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e) }
    const onDone = () => { setInstalled(true); setPrompt(null) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onDone)
    navigator.serviceWorker?.register('/sw.js').catch(() => {})
    QRCode.toDataURL(window.location.origin, { width: 480, margin: 2, color: { dark: '#2B4521', light: '#FFFFFF' } }).then(setQr).catch(() => {})
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onDone) }
  }, [])

  const install = async () => { if (!prompt) return; prompt.prompt(); try { await prompt.userChoice } catch {}; setPrompt(null) }

  return (
    <PageShell boot={boot} lang={lang} setLang={setLang} t={t} title={t('install_tab')} active="/install">
      <section className="flex flex-col items-center gap-3 rounded-3xl bg-[#2B4521] p-6 text-center text-white">
        <img src="/icon-192.png" alt="" width={96} height={96} className="rounded-3xl shadow-[0_6px_20px_rgba(0,0,0,.35)]" />
        <h1 className="text-[22px] font-bold leading-8">{t('install_title')}</h1>
        <p className="text-sm text-[#DCE6D6]">{t('share_msg')}</p>
      </section>

      {installed ? (
        <p className="flex items-center justify-center gap-2 rounded-2xl bg-[#E7EEE2] p-4 text-sm font-bold text-[#2B4521]"><Check size={18} aria-hidden />{t('install_done')}</p>
      ) : prompt ? (
        <button onClick={install} className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A]"><Download size={20} aria-hidden />{t('install_btn')}</button>
      ) : (
        <p className="rounded-2xl bg-white p-4 text-sm font-semibold leading-7 shadow-[0_1px_6px_rgba(22,32,26,.08)]">{ios ? t('install_ios') : t('install_other')}</p>
      )}

      {qr && (
        <section className="flex flex-col items-center gap-2 rounded-2xl bg-white p-5 shadow-[0_1px_6px_rgba(22,32,26,.08)]">
          <img src={qr} alt="QR" width={200} height={200} className="h-48 w-48 rounded-2xl" />
          <div className="text-xs text-[#55605A]" dir="ltr">madmonacairo.com</div>
        </section>
      )}
    </PageShell>
  )
}
