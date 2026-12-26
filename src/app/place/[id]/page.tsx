// صفحة ثابتة لكل مكان في شرم الشيخ (فندق، مزار، مطعم، صيدلية...) عشان يظهر في جوجل باسمه:
// الاسم بالعربي والإنجليزي، التصنيف، السعر الاسترشادي، الوصف، الصور ومصدرها، وزرار يفتحه على الخريطة.
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { sharmDb, getBoot, type Place } from '@/lib/sharm'

export const revalidate = 3600

const SITE = 'https://www.madmonacairo.com'
const TYPE: Record<string, string> = { hotel: 'Hotel', restaurant: 'Restaurant', cafe: 'CafeOrCoffeeShop', sight: 'TouristAttraction', beach: 'Beach', pharmacy: 'Pharmacy', supermarket: 'GroceryStore', shop: 'Store', hospital: 'Hospital', fuel: 'GasStation', exchange: 'BankOrCreditUnion', fun: 'EntertainmentBusiness', diving: 'SportsActivityLocation' }
const sym = (c?: string | null) => (c === 'USD' ? '$' : c === 'EUR' ? '€' : 'ج.م')

async function load(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const [{ data }, boot] = await Promise.all([sharmDb.rpc('sharm_places'), getBoot()])
  const p = ((data as Place[]) || []).find((x) => x.id === id)
  if (!p) return null
  const cat = boot?.categories.find((c) => c.code === p.c)?.name || {}
  return { p, cat }
}
const names = (p: Place) => {
  const n: any = p.n || {}
  const ar = n.ar || n.default || n.en || ''
  const en = n.en && n.en !== ar ? n.en : ''
  return { ar, en }
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const got = await load(params.id)
  if (!got) return { title: 'المكان مش موجود', robots: { index: false, follow: true } }
  const { p, cat } = got
  const { ar, en } = names(p)
  const d: any = p.d || {}
  const price = p.pf != null ? ` السعر يبدأ من ${p.pf} ${sym(p.pc)}.` : ''
  const description = `${ar}${en ? ` (${en})` : ''}: ${(cat as any).ar || ''} في شرم الشيخ.${p.free === true ? ' الدخول مجاني.' : ''}${price} ${(d.ar || d.en || '').slice(0, 140)} الموقع على الخريطة وتوصيلة له من مضمونة.`.replace(/\s+/g, ' ').trim()
  const img = (p.m as any)?.photos?.[0]?.url
  return {
    title: `${ar}${en ? ` | ${en}` : ''} — ${(cat as any).ar || 'شرم الشيخ'}`,
    description,
    alternates: { canonical: `/place/${p.id}` },
    openGraph: { type: 'article', url: `${SITE}/place/${p.id}`, title: `${ar}${en ? ` | ${en}` : ''}`, description, images: img ? [{ url: img }] : undefined },
  }
}

export default async function PlacePage({ params }: { params: { id: string } }) {
  const got = await load(params.id)
  if (!got) notFound()
  const { p, cat } = got
  const { ar, en } = names(p)
  const d: any = p.d || {}
  const m: any = p.m || {}
  const photos: any[] = (m.photos || []).slice(0, 3)
  const note: any = p.pn || {}
  const ld = {
    '@context': 'https://schema.org', '@type': TYPE[p.c] || 'Place', name: ar, alternateName: en || undefined, url: `${SITE}/place/${p.id}`,
    description: d.ar || d.en || undefined, image: photos.map((x) => x.url).filter(Boolean), telephone: p.ph || undefined, sameAs: p.w ? [/^https?:/.test(p.w) ? p.w : `https://${p.w}`] : undefined,
    geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lng },
    address: { '@type': 'PostalAddress', addressLocality: 'Sharm El Sheikh', addressRegion: 'South Sinai', addressCountry: 'EG' },
    isAccessibleForFree: p.free === true ? true : undefined,
    priceRange: p.pf != null ? `${p.pf}+ ${p.pc || 'EGP'}` : undefined,
  }
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-[#F6F5F0] text-[#16201A]">
      <header className="flex items-center gap-3 bg-[#2B4521] px-4 py-3 text-white">
        <Link href="/" aria-label="Madmona"><img src="/madmona-logo.png" alt="Madmona" width={44} height={44} className="rounded-xl" /></Link>
        <div className="min-w-0 flex-1 text-sm font-semibold leading-5">Madmona · مضمونة شرم الشيخ<span className="block text-xs font-normal text-[#DCE6D6]">خريطة المدينة والخدمات</span></div>
        <Link href="/map" className="flex h-10 items-center rounded-xl bg-white/15 px-3 text-xs font-bold">الخريطة</Link>
      </header>
      {photos[0] && <img src={photos[0].url} alt={ar} className="h-56 w-full object-cover" />}
      <main className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <div className="text-xs font-bold text-[#A84B06]">{(cat as any).ar} · شرم الشيخ</div>
          <h1 className="text-[26px] font-bold leading-9">{ar}</h1>
          {en && <p className="text-base text-[#55605A]" dir="ltr" lang="en">{en}</p>}
        </div>
        {(p.free === true || p.pf != null) && (
          <div className="flex flex-wrap gap-2">
            {p.free === true && <span className="rounded-full bg-[#E2EEDB] px-3 text-sm font-bold leading-8 text-[#2B4521]">الدخول مجاني</span>}
            {p.pf != null && <span className="rounded-2xl bg-[#FDE7D3] px-3 py-1.5 text-sm font-bold leading-6 text-[#7A3A05]">يبدأ من <span dir="ltr">{p.pf} {sym(p.pc)}</span>{note.ar ? ` · ${note.ar}` : ''}</span>}
          </div>
        )}
        {(d.ar || d.en) && <p className="text-[15px] leading-8">{d.ar || d.en}</p>}
        {(p.h || p.ph) && (
          <div className="rounded-2xl bg-white p-4 text-sm leading-7 shadow-[0_1px_6px_rgba(22,32,26,.08)]">
            {p.h && <div>{p.h}</div>}
            {p.ph && <a href={`tel:${p.ph.replace(/[^+0-9]/g, '')}`} dir="ltr" className="font-bold text-[#2B4521] underline">{p.ph}</a>}
          </div>
        )}
        {photos.length > 1 && <div className="grid grid-cols-2 gap-2">{photos.slice(1).map((x, i) => <img key={i} src={x.url} alt={`${ar} ${i + 2}`} loading="lazy" className="h-32 w-full rounded-2xl object-cover" />)}</div>}
        {photos.some((x) => x.author) && <p className="text-[11px] text-[#55605A]" dir="ltr">Photos: {photos.filter((x) => x.author).map((x) => `${x.author}${x.license ? ` · ${x.license}` : ''}`).join(' | ')}</p>}
        <Link href={`/map?p=${p.id}`} className="mt-1 flex h-14 items-center justify-center rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A]">افتح المكان على الخريطة واطلب توصيلة</Link>
        {p.c === 'hotel' && <Link href={`/stays?place=${p.id}`} className="flex h-12 items-center justify-center rounded-2xl border border-[#2B4521] bg-white text-sm font-bold text-[#2B4521]">غرف ووحدات للإيجار في {ar}</Link>}
        <nav className="mt-2 flex flex-wrap gap-2 text-sm font-semibold text-[#2B4521]">
          {[['/', 'الرئيسية'], ['/map', 'خريطة شرم الشيخ'], ['/stays', 'غرف فندقية'], ['/cars', 'إيجار عربيات'], ['/trips', 'رحلات وسهرات'], ['/food', 'مطاعم'], ['/mart', 'سوبرماركت'], ['/pharmacy', 'صيدلية']].map(([h, l]) => <Link key={h} href={h} className="rounded-full bg-white px-3 leading-9 shadow-[0_1px_4px_rgba(22,32,26,.08)]">{l}</Link>)}
        </nav>
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
    </div>
  )
}
