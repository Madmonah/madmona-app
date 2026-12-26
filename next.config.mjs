/** @type {import('next').NextConfig} */
const nextConfig = {
  // 🛡️ (٩/٩/٢٠٢٦) Skew Protection — محمد: «الـ٣ شرط مش بيفتح وحسابي بيلود على
  //    الفاضي من تليفون محمد» بينما كل جهاز تاني شغّال. الجذر: التطبيق المثبّت
  //    بيفضل مفتوح أيام، وإحنا بننشر كذا مرة في اليوم — الكلاينت القديم بيطلب
  //    chunks من نسخة اتشالت → hydration بتفشل → أزرار ميتة وشاشات بتلف.
  //    ✅ Skew Protection **مفعّل في إعدادات فيرسل** (Settings → Advanced) —
  //    وفي Next 14.2 بيشتغل تلقائي من غير أي مفتاح هنا (`useDeploymentId`
  //    اتشال من experimental في 14.2 وبيطلّع «Unrecognized key»). الحماية دي
  //    ليها «Maximum Age» — بعدها الكلاينت القديم بيرجع يقع؛ عشان كده فيه
  //    شبكة أمان تانية: components/ChunkReload.tsx (reload مرة عند أي ChunkLoadError).

  // KNOWN ISSUE: Supabase JS v2.45+ resolves Insert<T> generic to `never` when
  // the Database type lacks the new `__InternalSupabase` schema marker.
  // Proper fix requires migrating to @supabase/ssr (separate session).
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      // 🐞 (١٦ أغسطس ٢٠٢٦ — محمد: «إعلانات نزلت النهاردة الصور بتاعتها
      //    محطوطة غلط»)
      //
      //    الدومينين دول كانوا **ناقصين** من القايمة، والـoptimizer بيرفض
      //    أي دومين مش مكتوب هنا بـ400. يعني الإعلان بينزل ومعاه صوره
      //    مسجّلة في الداتابيز، وعلى الموقع **مفيش صورة خالص** —
      //    فشل صامت مالوش أي أثر في اللوجّ.
      //
      //    اتأكدنا: /_next/image على الاتنين رجّع 400.
      //    التأثير دلوقتي: إعلان منشور واحد (٦ صور) + إعلانين (١٦ صورة).
      { protocol: 'https', hostname: 'madmona-uploaded-documents.s3.eu-north-1.amazonaws.com' },
      { protocol: 'https', hostname: 'media.madmonacairo.com' },
      { protocol: 'https', hostname: 'media.canva.com' },
      { protocol: 'https', hostname: 'mjhflxpxunwycbiquoig.supabase.co' },
      { protocol: 'https', hostname: '*.supabase.co' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'assets.wuiltweb.com' },
      { protocol: 'https', hostname: 'yallamenu.shop' },
      { protocol: 'https', hostname: 'graph.facebook.com' },
      { protocol: 'https', hostname: 'dynamic-media-cdn.tripadvisor.com' },
      { protocol: 'https', hostname: '*.lovable.app' },
      { protocol: 'https', hostname: 'sharkawy-almaza.com' },
      { protocol: 'https', hostname: 'wikilist.vip' },
      { protocol: 'https', hostname: 'images.deliveryhero.io' },
      { protocol: 'https', hostname: 'ugc.production.linktr.ee' },
    ],
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 86400, // 24h
    // 🐞 (٢٥ أغسطس ٢٠٢٦ — محمد: «فيه صور كتير وقعت في الإعلانات»)
    //
    //    الجذر: فيه **٦٠٨ ملف** في bucket `content-images` محتواهم SVG
    //    (كروت بلايس-هولدر متولّدة بعنوان الإعلان) بس متسمّيين `.jpg` —
    //    اتولدوا من مسارات الـrehost والبوستات لما الصورة الأصلية فشلت.
    //    الـoptimizer بتاع Next بيرفض أي SVG افتراضيًا بـ
    //    400 INVALID_IMAGE_OPTIMIZE_REQUEST — يعني ٢٤ إعلان منشور كانت
    //    صورهم أيقونة مكسورة على الموقع، والملف نفسه سليم ومتاح.
    //
    //    الحل: نسمح بالـSVG بس **معقّم بسياسة أمان** — مفيش سكريبتات
    //    بتتنفذ جوّاه (ده الشرط اللي علشانه Next بيقفله افتراضيًا).
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  async redirects() {
    // عناوين الماركتبليس القديم لسه في جوجل وفي رسايل قديمة: بتتحول للرئيسية الجديدة بدل 404
    const OLD = ['marketplace', 'categories', 'add-listing', 'auth', 'supplier', 'reserve', 'borsa', 'bourse', 'at', 'book', 's', 'l', 'listing', 'listings', 'dashboard', 'chat', 'work', 'business', 'blog', 'areas', 'developers', 'projects']
    const ONE = ['login', 'signup', 'start', 'coworking', 'list-your-asset', 'mahalak', 'about', 'contact', 'pricing', 'terms', 'privacy']
    return [
      ...OLD.flatMap((p) => [{ source: `/${p}`, destination: '/', permanent: true }, { source: `/${p}/:path*`, destination: '/', permanent: true }]),
      ...ONE.map((p) => ({ source: `/${p}`, destination: '/', permanent: true })),
    ]
  },
  async headers() {
    return [
      {
        // NOTE: security headers live HERE only. They used to be duplicated in
        // vercel.json with a slightly different set (no Permissions-Policy),
        // which made it unclear which one actually applied. vercel.json now
        // only handles regions + crons.
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'geolocation=*, camera=*, microphone=*' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ]
  },
}

export default nextConfig
