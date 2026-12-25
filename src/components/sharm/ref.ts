// «شير واكسب» مربوط بالتليفون نفسه: كل تليفون/متصفح ليه رقم تعريفي ثابت (سيريال) بيتولد أول مرة ويتحفظ عليه.
// المتصفح مايقدرش يقرا سيريال الجهاز الحقيقي (IMEI)، فده أقرب بديل: رقم عشوائي محفوظ في التخزين وفي كوكي.
import { sharmDb } from '@/lib/sharm'

const KEY = 'sharm_device'

export function deviceId(): string {
  if (typeof window === 'undefined') return ''
  let id = ''
  try { id = localStorage.getItem(KEY) || '' } catch {}
  if (!/^[A-Za-z0-9-]{16,64}$/.test(id)) {
    const m = document.cookie.match(/(?:^|; )sharm_device=([A-Za-z0-9-]{16,64})/)
    id = m ? m[1] : ''
  }
  if (!id) {
    try { id = crypto.randomUUID() } catch {
      const b = new Uint8Array(16); crypto.getRandomValues(b)
      id = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
    }
  }
  try { localStorage.setItem(KEY, id) } catch {}
  try { document.cookie = `sharm_device=${id}; path=/; max-age=63072000; samesite=lax` } catch {}
  return id
}

// اتفتح لينك شير (?r=CODE): التليفون ده يتسجل على صاحب الكود (لو مش متسجل على حد قبل كده)
export function captureRef() {
  if (typeof window === 'undefined') return
  const id = deviceId()
  const code = (new URLSearchParams(window.location.search).get('r') || '').toUpperCase()
  if (!/^[A-Z0-9]{6}$/.test(code) || !id) return
  try { localStorage.setItem('sharm_ref', code) } catch {}
  sharmDb.rpc('sharm_ref_open', { p_code: code, p_device: id }).then(() => {})
}

// بعد أول طلب/مشوار: الزبون يتحسب لصاحب الكود اللي التليفون متسجل عليه (لو فيه)
export function attachRef(phone: string) {
  const id = deviceId()
  if (id && phone) sharmDb.rpc('sharm_ref_attach', { p_device: id, p_phone: phone }).then(() => {})
}
