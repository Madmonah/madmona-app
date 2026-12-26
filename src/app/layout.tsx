import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Sans_Arabic } from 'next/font/google'
import './globals.css'
import Track from '@/components/sharm/Track'

const font = IBM_Plex_Sans_Arabic({ subsets: ['arabic', 'latin'], weight: ['400', '500', '600', '700'], display: 'swap' })

const SITE = 'https://www.madmonacairo.com'
const TITLE = 'Madmona مضمونة | شرم الشيخ Sharm El Sheikh: مشاوير، غرف فندقية، رحلات وخريطة المدينة'
const DESC = 'Madmona (مضمونة): كل اللي تحتاجه في شرم الشيخ من تطبيق واحد: مشوار بالسعر اللي تعرضه، سوبرماركت وصيدلية، غرف ووحدات فندقية، إيجار عربيات، رحلات وسهرات، وخريطة فيها أكتر من 800 مكان وأسعار العملات. الدفع كاش عند الاستلام. Madmona: rides, hotel rooms, car rental, trips and a city map of Sharm El Sheikh.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: '%s | Madmona مضمونة' },
  description: DESC,
  applicationName: 'Madmona',
  keywords: ['Madmona', 'Madmona Sharm El Sheikh', 'Madmona app', 'شرم الشيخ', 'مضمونة', 'توصيل شرم الشيخ', 'تاكسي شرم الشيخ', 'خريطة شرم الشيخ', 'فنادق شرم الشيخ', 'أسعار فنادق شرم الشيخ', 'إيجار غرف فندقية شرم الشيخ', 'إيجار عربيات شرم الشيخ', 'رحلات شرم الشيخ', 'صيدلية شرم الشيخ', 'سوبرماركت شرم الشيخ', 'Sharm El Sheikh', 'Sharm El Sheikh taxi', 'Sharm El Sheikh map', 'Sharm El Sheikh hotels prices', 'car rental Sharm El Sheikh', 'Шарм-эль-Шейх такси', 'Шарм-эль-Шейх карта'],
  alternates: { canonical: '/' },
  openGraph: { type: 'website', url: SITE, siteName: 'Madmona', title: TITLE, description: DESC, locale: 'ar_EG', alternateLocale: ['en_US', 'ru_RU', 'it_IT', 'de_DE'], images: [{ url: '/og-madmona-2.png', width: 1200, height: 630, alt: 'Madmona Sharm El Sheikh' }] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC, images: ['/og-madmona-2.png'] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
  icons: { icon: '/favicon.ico', apple: '/apple-touch-icon.png' },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Madmona', statusBarStyle: 'default' },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#2B4521' }

// بيانات منظمة لجوجل: الموقع والنشاط والخدمات
const LD = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${SITE}/#site`, url: SITE, name: 'Madmona', alternateName: ['مضمونة', 'Madmona Sharm El Sheikh', 'مضمونة شرم الشيخ'], inLanguage: ['ar', 'en', 'ru', 'uk', 'it', 'de', 'pl', 'zh', 'ja', 'es'],
      potentialAction: { '@type': 'SearchAction', target: `${SITE}/map?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
    { '@type': 'Organization', '@id': `${SITE}/#org`, name: 'Madmona', alternateName: 'مضمونة', url: SITE, logo: `${SITE}/icon-512.png`, areaServed: { '@type': 'City', name: 'Sharm El Sheikh', containedInPlace: { '@type': 'Country', name: 'Egypt' } },
      makesOffer: ['Rides and transfers', 'Supermarket and pharmacy delivery', 'Hotel rooms and units for rent', 'Car rental', 'Trips and night shows', 'Restaurant bookings'].map((name) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name, areaServed: 'Sharm El Sheikh' } })) },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body className={`${font.className} bg-[#F6F5F0] text-[#16201A] antialiased`}>
        {children}
        <Track />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(LD) }} />
      </body>
    </html>
  )
}
