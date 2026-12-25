// One-off patch script (kept for the record): wires self sign-up into the app and the admin panel.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const ROOT = 'E:/madmona-app/src/'
let ok = true
const read = (f) => readFileSync(ROOT + f, 'utf8').replace(/\r\n/g, '\n')
function patch(file, pairs) {
  let s = read(file)
  for (const [a, b] of pairs) {
    if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, ':', a.slice(0, 70).replace(/\n/g, ' ')); continue }
    s = s.replace(a, () => b)
  }
  writeFileSync(ROOT + file, s)
}

mkdirSync(ROOT + 'app/join', { recursive: true })
writeFileSync(ROOT + 'app/join/page.tsx', `import JoinClient from '@/components/sharm/JoinClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'سجّل نشاطك — مضمونة شرم الشيخ' }

export default async function JoinPage() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">التسجيل مش متاح دلوقتي. جرّب تاني بعد شوية.</main>
  return <JoinClient boot={boot} />
}
`)

patch('components/sharm/HomeClient.tsx', [[
  `      </main>

      <nav className="sticky bottom-0`,
  `        <Link href="/join" className="flex h-12 items-center justify-center rounded-2xl border border-[#C9CFC6] bg-white text-sm font-bold text-[#2B4521]">{t('join_cta')}</Link>
      </main>

      <nav className="sticky bottom-0`,
]])

patch('components/sharm/StoreClient.tsx', [
  [`      <p className="text-sm leading-6 text-[#55605A]">كلّم مضمونة عشان تسجّل إيميلك على محلك.</p>`,
   `      <Link href="/join" className="flex h-12 items-center justify-center rounded-xl bg-[#FA8125] text-base font-bold text-[#16201A]">سجّل محلك من هنا</Link>`],
  [`      <button onClick={login} className="h-12 rounded-xl bg-[#2B4521] text-base font-bold text-white">ادخل بحساب جوجل</button>
    </div>,`,
   `      <button onClick={login} className="h-12 rounded-xl bg-[#2B4521] text-base font-bold text-white">ادخل بحساب جوجل</button>
      <Link href="/join" className="text-sm font-bold text-[#2B4521] underline">مش مسجل؟ سجّل محلك من هنا</Link>
    </div>,`],
])
patch('components/sharm/DriverClient.tsx', [
  [`      <p className="text-sm leading-6 text-[#55605A]">كلّم مضمونة عشان تسجّل إيميلك كسواق.</p>`,
   `      <Link href="/join?kind=driver" className="flex h-12 items-center justify-center rounded-xl bg-[#FA8125] text-base font-bold text-[#16201A]">سجّل كسواق من هنا</Link>`],
  [`      <button onClick={login} className="h-12 rounded-xl bg-[#2B4521] text-base font-bold text-white">ادخل بحساب جوجل</button>
    </div>,`,
   `      <button onClick={login} className="h-12 rounded-xl bg-[#2B4521] text-base font-bold text-white">ادخل بحساب جوجل</button>
      <Link href="/join?kind=driver" className="text-sm font-bold text-[#2B4521] underline">مش مسجل؟ سجّل كسواق من هنا</Link>
    </div>,`],
])

patch('components/sharm/AdminClient.tsx', [
  ['  const [busy, setBusy] = useState(false)', '  const [busy, setBusy] = useState(false)\n  const [detail, setDetail] = useState<any>(null) // بيانات ومستندات مقدم خدمة مفتوح للمراجعة'],
  ['  const setOwner = async (id: string, em: string) => {',
   `  const openDetail = async (id: string) => {
    if (detail?.id === id) { setDetail(null); return }
    const r = await db.rpc('sharm_admin_provider', { p_id: id })
    if (r.error) setErr(r.error.message); else setDetail(r.data)
  }
  const viewDoc = async (path: string) => {
    const r = await db.storage.from('provider-docs').createSignedUrl(path, 300)
    if (r.error || !r.data?.signedUrl) setErr('ماقدرتش أفتح الملف.'); else window.open(r.data.signedUrl, '_blank', 'noopener')
  }
  const setDoc = async (docId: string, status: string, providerId: string) => {
    const r = await db.rpc('sharm_admin_set_doc', { p_doc: docId, p_status: status })
    if (r.error) { setErr(r.error.message); return }
    const d = await db.rpc('sharm_admin_provider', { p_id: providerId })
    if (!d.error) setDetail(d.data)
    load()
  }
  const fieldValue = (f: any, v: any) => (f.type === 'select' ? pick((f.options || []).find((o: any) => o.v === v)?.l, 'ar') || v : v)

  const setOwner = async (id: string, em: string) => {`],
  [`                <button className="h-11 shrink-0 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white">احفظ</button>
              </form>`,
   `                <button className="h-11 shrink-0 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white">احفظ</button>
              </form>
              <button onClick={() => openDetail(p.id)} className="h-11 w-full rounded-xl border border-[#2B4521] text-sm font-bold text-[#2B4521]">
                البيانات والمستندات{p.self_signup ? ' · سجّل نفسه من التطبيق' : ''} · ناقص {p.docs_missing} أساسي · {p.docs_to_review} للمراجعة
              </button>
              {detail?.id === p.id && (
                <div className="w-full rounded-xl bg-[#F6F5F0] p-3 text-sm">
                  {detail.fields.filter((f: any) => f.type !== 'location' && detail.profile?.[f.code]).map((f: any) => (
                    <div key={f.code} className="flex justify-between gap-3 py-1"><span className="text-[#55605A]">{pick(f.label, 'ar')}</span><span className="text-end font-semibold">{String(fieldValue(f, detail.profile[f.code]))}</span></div>
                  ))}
                  {detail.profile?.lat != null && <a href={\`https://www.google.com/maps?q=\${detail.profile.lat},\${detail.profile.lng}\`} target="_blank" rel="noopener" className="font-bold text-[#2B4521] underline">الموقع على الخريطة</a>}
                  <div className="mt-2 divide-y divide-[#E4E7E2] border-t border-[#E4E7E2]">
                    {detail.documents.map((d: any) => (
                      <div key={d.code} className="flex flex-wrap items-center gap-2 py-2">
                        <span className="min-w-0 flex-1">{pick(d.name, 'ar')}{d.required ? (d.blocking ? ' (أساسي)' : ' (لاحقًا)') : ' (اختياري)'}</span>
                        <span className="text-xs font-bold">{({ missing: 'ما اترفعش', submitted: 'منتظر مراجعة', approved: 'مقبول', rejected: 'مرفوض' } as any)[d.status]}</span>
                        {d.path && <button onClick={() => viewDoc(d.path)} className="h-10 rounded-lg border border-[#C9CFC6] bg-white px-3 text-xs font-bold">عرض</button>}
                        {d.id && d.status !== 'approved' && <button onClick={() => setDoc(d.id, 'approved', p.id)} className="h-10 rounded-lg bg-[#2B4521] px-3 text-xs font-bold text-white">اقبل</button>}
                        {d.id && d.status !== 'rejected' && <button onClick={() => setDoc(d.id, 'rejected', p.id)} className="h-10 rounded-lg border border-[#C9CFC6] bg-white px-3 text-xs font-bold">ارفض</button>}
                      </div>
                    ))}
                  </div>
                </div>
              )}`],
  ['صاحب المحل بيدخل من <span dir="ltr">madmonacairo.com/store</span> والسواق من <span dir="ltr">madmonacairo.com/driver</span> بإيميل جوجل المسجل هنا.',
   'مقدم الخدمة والسواق بيسجّلوا نفسهم من <span dir="ltr">madmonacairo.com/join</span> ويظهروا هنا «منتظر التفعيل». صاحب المحل بيدخل من <span dir="ltr">/store</span> والسواق من <span dir="ltr">/driver</span>.'],
])
console.log('all anchors ok:', ok)
