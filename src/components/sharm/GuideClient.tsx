'use client'

// دليل السائح: أرقام الطوارئ، الفلوس والمواصلات، الأماكن المجانية، المزارات، البحر والغطس، وأماكن الخدمات (صيدليات، مستشفيات، صرافة...).
// كل الأماكن والأعداد والأسعار جاية من القاعدة، وكل مكان بيفتح صفحته، وكل تصنيف بيفتح الخريطة عليه.
import Link from 'next/link'
import {
  Siren, Ambulance, ShieldCheck, Flame, Banknote, CarFront, MapPin, ChevronLeft, Landmark, Waves, LifeBuoy,
  Pill, Hospital, Smartphone, Fuel, Plane, Umbrella, Camera,
} from 'lucide-react'
import { pick, type Boot, type Place } from '@/lib/sharm'
import { useLang } from './useLang'
import PageShell from './PageShell'
import RatesCard from './RatesCard'

const SOS = [
  { key: 'em_ambulance', tel: '123', Icon: Ambulance },
  { key: 'em_police', tel: '122', Icon: Siren },
  { key: 'em_tourist', tel: '126', Icon: ShieldCheck },
  { key: 'em_fire', tel: '180', Icon: Flame },
]
const NEED: [string, any][] = [['pharmacy', Pill], ['hospital', Hospital], ['exchange', Landmark], ['police', ShieldCheck], ['telecom', Smartphone], ['fuel', Fuel], ['transport', Plane]]
const SEA: [string, any][] = [['beach', Umbrella], ['diving', LifeBuoy]]
const CARD = 'rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]'
const photo = (p: Place) => (p.m as any)?.photos?.[0]?.url as string | undefined

export default function GuideClient({ boot, places, fares }: { boot: Boot; places: Place[]; fares: Record<string, number> }) {
  const { lang, setLang, t } = useLang(boot)
  const catName = (c: string) => pick(boot.categories.find((x) => x.code === c)?.name, lang)
  const count = (c: string) => places.filter((p) => p.c === c).length
  // اللي ليه صورة الأول
  const byPhoto = (a: Place, b: Place) => Number(!!photo(b)) - Number(!!photo(a))
  const free = places.filter((p) => p.free === true).sort(byPhoto)
  const sights = places.filter((p) => p.c === 'sight' && p.free !== true).sort(byPhoto).slice(0, 12)
  const services = boot.services.filter((s) => s.config?.href)

  const row = (list: Place[]) => (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {list.map((p) => (
        <Link key={p.id} href={`/place/${p.id}`} data-guide-place className="relative h-[168px] w-[150px] shrink-0 snap-start overflow-hidden rounded-3xl bg-[#2B4521] shadow-[0_3px_12px_rgba(22,32,26,.16)]">
          {photo(p)
            ? <img src={photo(p)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            : <span className="absolute inset-0 flex items-center justify-center bg-[#3C5E2E]"><Camera size={30} className="text-white/35" aria-hidden /></span>}
          <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/5 to-transparent" />
          {p.free === true && <span className="absolute start-2.5 top-2.5 rounded-full bg-[#FA8125] px-2.5 text-[11px] font-bold leading-6 text-[#16201A]">{t('free')}</span>}
          <span className="absolute inset-x-3 bottom-3 text-start text-[14px] font-bold leading-5 text-white">{pick(p.n, lang)}</span>
        </Link>
      ))}
    </div>
  )
  const head = (title: string, c?: string) => (
    <div className="flex items-center justify-between">
      <h2 className="text-[17px] font-bold">{title}</h2>
      {c && <Link href={`/map?c=${c}`} className="flex h-10 items-center gap-0.5 text-[13px] font-bold text-[#2B4521]">{t('see_all_map')}<ChevronLeft size={16} className="ltr:rotate-180" aria-hidden /></Link>}
    </div>
  )
  const tiles = (list: [string, any][]) => (
    <div className="grid grid-cols-2 gap-2.5">
      {list.filter(([c]) => count(c) > 0).map(([c, Icon]) => (
        <Link key={c} href={`/map?c=${c}`} data-guide-cat={c} className="flex min-h-[60px] items-center gap-3 rounded-2xl bg-white px-3.5 py-2.5 shadow-[0_1px_6px_rgba(22,32,26,.08)]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF3EA] text-[#2B4521]"><Icon size={20} aria-hidden /></span>
          <span className="min-w-0"><span className="block truncate text-sm font-bold leading-5">{catName(c)}</span><span className="block text-xs text-[#55605A]">{count(c)} {t('places')}</span></span>
        </Link>
      ))}
    </div>
  )

  return (
    <PageShell boot={boot} lang={lang} setLang={setLang} t={t} title={t('tile_guide')} active="/guide">
      <section className="rounded-3xl bg-[#2B4521] p-5 text-white">
        <h1 className="text-[22px] font-bold leading-8">{t('tile_guide')}</h1>
        <p className="mt-1.5 text-sm leading-6 text-[#DCE6D6]">{t('guide_sub')}</p>
      </section>

      <section className={CARD}>
        <h2 className="text-[17px] font-bold">{t('emergency')}</h2>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {SOS.map(({ key, tel, Icon }) => (
            <a key={tel} href={`tel:${tel}`} data-sos={tel} className="flex min-h-[64px] items-center gap-3 rounded-2xl bg-[#FBE9E7] px-3.5 py-2">
              <Icon size={24} className="shrink-0 text-[#A61E2B]" aria-hidden />
              <span className="min-w-0"><span className="block text-xl font-bold leading-6 text-[#8A1C1C]" dir="ltr">{tel}</span><span className="block truncate text-xs font-semibold text-[#3F4A43]">{t(key)}</span></span>
            </a>
          ))}
        </div>
      </section>

      <section className={CARD}>
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EEF3EA] text-[#2B4521]"><Banknote size={22} aria-hidden /></span>
          <div><h2 className="text-base font-bold">{t('guide_money_t')}</h2><p className="mt-1 text-sm leading-6 text-[#3F4A43]">{t('guide_money_b')}</p></div>
        </div>
        <div className="mt-4 flex items-start gap-3 border-t border-[#EEF0EC] pt-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFE6CF] text-[#A84B06]"><CarFront size={22} aria-hidden /></span>
          <div>
            <h2 className="text-base font-bold">{t('guide_ride_t')}</h2>
            <p className="mt-1 text-sm leading-6 text-[#3F4A43]">{t('guide_ride_b').replace('{usd}', String(fares.shop_trip_fee_usd ?? 5))}</p>
            {fares.taxi_flag_egp > 0 && <p className="mt-1 text-xs leading-5 text-[#55605A]">{t('taxi_ref').replace('{flag}', String(fares.taxi_flag_egp)).replace('{km}', String(fares.taxi_per_km_egp))}</p>}
            <Link href="/map" className="mt-2.5 flex h-11 w-fit items-center gap-2 rounded-xl bg-[#FA8125] px-4 text-sm font-bold text-[#16201A]"><MapPin size={16} aria-hidden />{t('open_map')}</Link>
          </div>
        </div>
      </section>

      <RatesCard lang={lang} t={t} />

      {free.length > 0 && <>{head(t('guide_free_t'), 'free')}{row(free)}</>}
      {sights.length > 0 && <>{head(catName('sight'), 'sight')}{row(sights)}</>}

      <h2 className="flex items-center gap-2 text-[17px] font-bold"><Waves size={19} className="text-[#1B4A86]" aria-hidden />{t('guide_sea_t')}</h2>
      {tiles(SEA)}

      <h2 className="text-[17px] font-bold">{t('guide_need_t')}</h2>
      {tiles(NEED)}

      {services.length > 0 && (
        <nav className="flex flex-wrap gap-2 pt-1">
          {services.map((s) => <Link key={s.code} href={s.config!.href!} className="rounded-full bg-white px-3.5 text-sm font-semibold leading-10 text-[#2B4521] shadow-[0_1px_4px_rgba(22,32,26,.08)]">{pick(s.name, lang)}</Link>)}
        </nav>
      )}
    </PageShell>
  )
}
