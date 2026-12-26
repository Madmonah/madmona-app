import type { MetadataRoute } from 'next'

// صفحات الزباين مفتوحة لمحركات البحث. لوحات مقدمي الخدمة والأدمن والـAPI مقفولة.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/store', '/driver', '/host', '/orders', '/api/'] }],
    sitemap: 'https://www.madmonacairo.com/sitemap.xml',
    host: 'https://www.madmonacairo.com',
  }
}
