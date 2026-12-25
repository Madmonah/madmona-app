'use client'

// كود «شير واكسب»: أول لينك فيه ?r=CODE بيتحفظ على الجهاز، وبيتبعت مع تسجيل مقدم الخدمة أو أول طلب للزبون.
const KEY = 'sharm_ref'

export function captureRef() {
  try {
    const code = new URLSearchParams(window.location.search).get('r')
    if (code && /^[A-Za-z0-9]{4,12}$/.test(code) && !localStorage.getItem(KEY)) localStorage.setItem(KEY, code.toUpperCase())
  } catch {}
}
export function savedRef(): string | null {
  try { return localStorage.getItem(KEY) } catch { return null }
}
