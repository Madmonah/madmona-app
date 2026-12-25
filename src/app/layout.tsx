import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Sans_Arabic } from 'next/font/google'
import './globals.css'

const font = IBM_Plex_Sans_Arabic({ subsets: ['arabic', 'latin'], weight: ['400', '500', '600', '700'], display: 'swap' })

export const metadata: Metadata = {
  title: 'مضمونة — شرم الشيخ',
  description: 'مضمونة فكرة ابتدت في القاهرة، واخترنا شرم الشيخ للانطلاق. مشاوير، مطاعم، سوبرماركت وصيدليات، رحلات، ودليل وخريطة للمدينة. افتتاح تجريبي.',
  icons: { icon: '/favicon.ico', apple: '/apple-touch-icon.png' },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'مضمونة', statusBarStyle: 'default' },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#2B4521' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body className={`${font.className} bg-[#F6F5F0] text-[#16201A] antialiased`}>{children}</body>
    </html>
  )
}
