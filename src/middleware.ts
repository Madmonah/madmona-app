// src/middleware.ts
// =====================================================================
// (1) نطاقات التجار الفرعية: sa3dawy.madmonacairo.com → ستورفرنت /s/sa3dawy
// (2) حارس لوحة الإدارة — يعترض /admin/* ويحوّل لصفحة الدخول لو مفيش جلسة.
//     استثناءات على /admin/business-finance/<supplierId>/*:
//       (أ) بيزنس "تحت التفاوض" (is_trial_open_supplier) → تفتح بلا حساب.
//       (ب) أونر/مدير حقيقي لنفس البيزنس ده بالذات (كوكي madmona_owner_token
//           + owner_check_by_token) — انظر ملاحظة ١٩ أغسطس تحت.
// (3) 🔒 (١٢ أغسطس ٢٠٢٦) حارس مركزي على /api/admin/* — مراجعة الأمان لقت
//     ٢٠ من ٥٢ مسار أدمن API من غير أي حماية (الحماية كانت اختيارية لكل
//     ملف). دلوقتي الحماية مركزية هنا: أي مسار /api/admin/* لازم معاه
//     واحدة من: جلسة موظف مضمونة صحيحة، أو Bearer secret سيرفر-لسيرفر
//     (CRON_SECRET / WA_SERVICE_SECRET). الفحوصات الداخلية في الملفات
//     نفسها فضلت زي ما هي (دفاع مضاعف).
//
// 🔐 (١٩ أغسطس ٢٠٢٦ — محمد: «عايز الدخول للأدمن يكون عن طريق ايميل - رقم
//    تليفون - باسورد») — الباسورد المشترك الواحد (ADMIN_PW_SHA256) اتلغى
//    بالكامل. كل موظف بقى ليه جلسة مستقلة في platform_admin_sessions —
//    بنتأكد منها هنا بنداء REST خفيف (مفيش node:crypto على الـedge).
//
// 🌉 (نفس اليوم — محمد: «فعّل ده لأي صفحة B2B أو نشاط كلاود») — لوحة
//    الشركاء (/owner/[supplierId]) بتوجّه كل أزرارها (الفريق، الحجوزات...)
//    لصفحات /admin/business-finance/<supplierId>/* — واللي بقت دلوقتي
//    مقفولة على موظفي مضمونة بس. أصحاب بيزنس B2B الحقيقيين (بره فترة
//    التجربة) كانوا هيتقفوا برة صفحات بيزنسهم هم نفسهم. الحل: نفس منطق
//    استثناء التجربة، بس بدل ما نتأكد إن البيزنس "تحت تفاوض"، نتأكد إن
//    صاحب الطلب أونر/مدير فعّال لنفس البيزنس ده (owner_check_by_token).
// =====================================================================

import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { ADMIN_ENTRY_PATH, isListingsStaffRequest } from './lib/adminGate'
import { PLATFORM_ADMIN_COOKIE } from './lib/platformAdminConst'

// كل subdomain تاجر → الـ slug بتاع ستورفرنته
// إضافة تاجر جديد = سطر واحد هنا + ربط الـ DNS + الدومين في Vercel.
const MERCHANT_SUBDOMAINS: Record<string, string> = {
  sa3dawy: 'sa3dawy',
}


// هل توكن الجلسة ده صالح؟ — نداء REST خفيف على جدول الجلسات (edge-safe)
async function isValidAdminSession(token: string): Promise<boolean> {
  if (!token) return false
  try {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!base || !serviceKey) return false
    const nowIso = new Date().toISOString()
    const res = await fetch(
      `${base}/rest/v1/platform_admin_sessions?token=eq.${encodeURIComponent(token)}&expires_at=gt.${encodeURIComponent(nowIso)}&select=token`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    )
    if (!res.ok) return false
    const rows = await res.json()
    return Array.isArray(rows) && rows.length > 0
  } catch {
    return false
  }
}

// هل الطلب معاه اعتماد أدمن/سيرفر صالح؟ (لمسارات /api/admin/*)
async function hasAdminApiCredential(req: NextRequest): Promise<boolean> {
  // (أ) جلسة موظف مضمونة — المتصفح بيبعتها تلقائيًا مع نداءات اللوحة
  const cookie = req.cookies.get(PLATFORM_ADMIN_COOKIE)?.value
  if (cookie && (await isValidAdminSession(cookie))) return true

  // (ب) أسرار سيرفر-لسيرفر — الكرونات وEdge Functions
  const bearer = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const serverSecrets = [process.env.CRON_SECRET, process.env.WA_SERVICE_SECRET].filter(Boolean)
  if (bearer && serverSecrets.includes(bearer)) return true
  const maSecret = req.headers.get('x-madmona-secret')
  if (maSecret && serverSecrets.includes(maSecret)) return true

  return false
}

export async function middleware(req: NextRequest) {
  // 🚧 (٢٥ ديسمبر ٢٠٢٦) افتتاح تجريبي — المشروع بيتحول لشرم الشيخ والداتا القديمة اتمسحت.
  // كل الصفحات تعرض الصفحة المؤقتة، وكل الـAPI القديمة ترد 503، لحد ما الكود الجديد ينزل.
  // الرجوع: NEXT_PUBLIC_SOFT_OPENING=off
  if (process.env.NEXT_PUBLIC_SOFT_OPENING !== 'off') {
    if (req.nextUrl.pathname.startsWith('/api/')) {
      return NextResponse.json({ ok: false, error: 'soft_opening' }, { status: 503 })
    }
    const holdUrl = req.nextUrl.clone()
    holdUrl.pathname = '/soft-opening.html'
    holdUrl.search = ''
    return NextResponse.rewrite(holdUrl)
  }
  const host = (req.headers.get('host') || '').toLowerCase()
  const sub = host.split('.')[0]
  const path = req.nextUrl.pathname

  // (1) لو الطلب جاي من subdomain تاجر على الجذر → اعرض ستورفرنته
  if (MERCHANT_SUBDOMAINS[sub] && path === '/') {
    const url = req.nextUrl.clone()
    url.pathname = `/s/${MERCHANT_SUBDOMAINS[sub]}`
    return NextResponse.rewrite(url)
  }

  // (2) 🔗 (١٤/٩/٢٠٢٦) محمد: «هل فيه لينك تحويل واضح؟» ثم «أنا مش هحط حاجة». لينك بايو إنستجرام بيودّي على الهوم
  //    (utm_source=ig) وتعديله من الويب مقفول («only available on mobile»). فأي زيارة للهوم جاية من بايو سوشيال
  //    بتتحوّل لـ/start بنفس المصدر — اللينك القديم بيبقى لينك تحويل من غير ما حد يلمس التطبيق.
  if (path === '/') {
    const src = (req.nextUrl.searchParams.get('utm_source') || '').toLowerCase()
    const SOCIAL_BIO: Record<string, string> = { ig: 'instagram', instagram: 'instagram', tiktok: 'tiktok', tt: 'tiktok', threads: 'threads' }
    if (SOCIAL_BIO[src]) {
      const url = req.nextUrl.clone()
      url.pathname = '/start'
      url.search = `?utm_source=${SOCIAL_BIO[src]}&utm_medium=bio&utm_campaign=erp1000`
      return NextResponse.redirect(url, 302)
    }
  }

  // (3) حارس /api/admin/* — رد 401 JSON (مش redirect: دي API مش صفحة)
  if (path.startsWith('/api/admin')) {
    if (await hasAdminApiCredential(req)) return NextResponse.next()
    /* 🧑‍💼 (٢٥ أغسطس ٢٠٢٦) محمد: «اعلانات شهد لسة مش بتنزل مع انها ضايفاها
       من تاب شغلي». موظفين مضمونة بيدخلوا من الأبليكيشن بجلسة Supabase
       (توكن JWT) مش بكوكي اللوحة — فالحارس هنا كان بيرميهم 401 قبل ما
       الراوت نفسه يشتغل، وأي إضافة/رفع صور كانت بتفشل. الحل: مسارات
       الإعلانات بس بتقبل توكن جلسة لو صاحبه staff إعلانات متأكد منه
       (is_listings_staff_uid). الراوتات نفسها بتعيد الفحص (دفاع مضاعف)
       و/api/admin/rpc بيحصر الدوال المسموحة للـstaff. */
    const LISTINGS_API = ['/api/admin/rpc', '/api/admin/listing-photo', '/api/admin/listing-drafts', '/api/admin/listings']
    if (LISTINGS_API.some((p) => path === p || path.startsWith(p + '/'))
        && (await isListingsStaffRequest(req))) {
      return NextResponse.next()
    }
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  }

  // (2) حارس لوحة الإدارة — على /admin فقط
  if (path.startsWith('/admin')) {
    const token = req.cookies.get(PLATFORM_ADMIN_COOKIE)?.value
    if (token && (await isValidAdminSession(token))) return NextResponse.next()

    /* 🧑‍💼 (٢٥ أغسطس ٢٠٢٦) شاشات الإعلانات — نفس منطق استثناء
       business-finance تحت: جلسة الأبليكيشن في localStorage والحارس ده
       على الـedge مايشوفهاش، فكان بيرمي موظفي الإعلانات على /admin-entry.
       الصفحة نفسها بتتصرف مع اللي معندوش حق (كل عملياتها بتتأكد على
       السيرفر + RLS). */
    if (path === '/admin/listings' || path.startsWith('/admin/drafts')) {
      return NextResponse.next()
    }
    // 🔗 (١٠/٩/٢٠٢٦) محمد: «لو عايز أبعت اللينك ده لشركة تضيف نفسها مش بينفع — بيطلب تسجيل حساب».
    //    الزائر اللي بيفتح فورم الشركاء بتاع الأدمن بيتحوّل على التسجيل الذاتي /start (→ /supplier/register).
    if (path.startsWith('/admin/business-partners/new')) {
      return NextResponse.redirect(new URL('/start', req.url))
    }

    // استثناءات /admin/business-finance/<uuid>[/...]:
    //   (أ) البيزنس تحت التفاوض (تجربة مفتوحة) — بلا حساب خالص
    //   (ب) أونر/مدير حقيقي لنفس البيزنس ده — بوابة الشركاء /owner/*
    const m = path.match(/^\/admin\/business-finance\/([0-9a-fA-F-]{36})(?:\/|$)/)
    if (m) {
      /* 🚪 (٢١ أغسطس ٢٠٢٦) لوحة البيزنس بتعدّي من الحارس ده، والصفحة نفسها
         هي اللي بتقرر.

         محمد: «الداشبورد أو لوحة الإدارة اللي في تاب حسابي مبقتش تفتح».

         السبب: جلسة الأبليكيشن متخزّنة في **localStorage** مش في كوكي
         (`supabase-browser.ts` بيستخدم `safeStorage`) — والـmiddleware
         بيشتغل على الـedge ومابيشوف غير الكوكيز. يعني الموظف أو صاحب
         البيزنس اللي مسجّل دخول عادي، الحارس **مايقدرش يشوف جلسته أصلًا**
         فبيرميه على `/admin-entry`. وده بيحصل **قبل** ما حارس الصفحة
         نفسها يشتغل — وهو اللي بيعرف يتعامل مع كل الحالات.

         أنا اللي كشفت المشكلة دي لما حطيت تابات اللوحة في «حسابي»
         (كوميت 00d252ab) — اللينكات بقت بتوصل لمكان الحارس بيقفله.

         مش خطر: `layout.tsx` بتاع اللوحة بيفحص أربع حالات (كوكي الأدمن ·
         توكن المالك · عضوية البيزنس عن طريق `my_supplier_access` ·
         التجربة المفتوحة) وبيوقف العرض لو مفيش حق. والداتا كلها محميّة
         بالـRLS على مستوى الداتابيز مهما حصل. */
      return NextResponse.next()
    }

    // 🔑 (١٠/٩/٢٠٢٦) محمد: «صاحب البيزنس لما بيدخل من الأبليكيشن بيقوله (حساب غير موجود)» — كان بيتحوّل على
    //    /admin-entry (باب فريق مضمونة بإيميل+باسورد) فبيدخل رقمه وبياخد «الحساب ده مش موجود». الباب الموحّد /login
    //    بيقبل الكل: أدمن اللوحة (بيفتح الكوكي كمان) · موظف · صاحب بيزنس بجوجل/واتساب — وبيرجّعه لنفس الصفحة.
    const url = req.nextUrl.clone()
    url.pathname = '/login'
    url.search = ''
    url.searchParams.set('next', path)
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

// يشتغل على الجذر (لكشف الـ subdomain) وعلى /admin (للحارس) وعلى /api/admin (حارس الـAPI)
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|soft-opening.html|sharm-map.html|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|woff2?)$).*)'],
}
