'use client'

// منيو الكافيه أو المطعم من لوحة صاحبه: يضيف الصنف بقسمه واسمه ووصفه وسعره وصورته، يعدّله، يوقفه مؤقتًا أو يمسحه.
// اللي بيتكتب هنا هو اللي الزبون بيشوفه ويطلب منه.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Camera, Pencil, Trash2 } from 'lucide-react'
import { pick } from '@/lib/sharm'
import { sharmAuth as db } from '@/lib/sharmAuth'

const SECTIONS = ['مشروبات ساخنة', 'قهوة', 'مشروبات باردة', 'عصائر', 'فطار', 'سندوتشات', 'مقبلات', 'سلطات', 'وجبات', 'بيتزا ومكرونة', 'مأكولات بحرية', 'حلويات']
const CARD = 'rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]'
const INPUT = 'h-12 w-full rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none'
const photoUrl = (path: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/listings/${path}`
const EMPTY = { id: '', section: '', name: '', name_en: '', description: '', price: '', photo: '', available: true }
const money = (n: any) => `${Number(n || 0).toFixed(2).replace(/\.00$/, '')} ج`

export default function MenuEditor({ sid }: { sid: string }) {
  const [items, setItems] = useState<any[] | null>(null)
  const [f, setF] = useState<typeof EMPTY | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    const { data, error } = await db.rpc('sharm_menu_mine', { p_provider: sid })
    if (error) { setMsg(error.message); setItems([]); return }
    setItems((data as any[]) || [])
  }, [sid])
  useEffect(() => { setItems(null); setF(null); load() }, [load])

  const groups = useMemo(() => {
    const g: Record<string, any[]> = {}
    for (const it of items || []) (g[it.section || 'أصناف تانية'] ||= []).push(it)
    return Object.entries(g)
  }, [items])
  const known = useMemo(() => Array.from(new Set([...(items || []).map((i) => i.section).filter(Boolean), ...SECTIONS])), [items])

  const upload = async (picked?: File) => {
    if (!picked || !f) return
    setBusy(true); setMsg('')
    const ext = (picked.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
    const path = `${sid}/menu-${Date.now()}.${ext}`
    const up = await db.storage.from('listings').upload(path, picked, { upsert: true, contentType: picked.type || undefined })
    setBusy(false)
    if (up.error) setMsg('الصورة ما اترفعتش. جرّب صورة JPG أو PNG أصغر.'); else setF({ ...f, photo: path })
  }
  const save = async () => {
    if (!f) return
    const price = Number(String(f.price).replace(',', '.'))
    if (!f.name.trim()) { setMsg('اكتب اسم الصنف.'); return }
    if (!isFinite(price) || price <= 0) { setMsg('اكتب السعر رقم صحيح.'); return }
    setBusy(true); setMsg('')
    const { error } = await db.rpc('sharm_menu_save', { p_provider: sid, p_id: f.id || null, p_data: { section: f.section, name: f.name, name_en: f.name_en, description: f.description, price, photo: f.photo, available: f.available } })
    setBusy(false)
    if (error) { setMsg(error.message.includes('menu_full') ? 'وصلت لأقصى عدد أصناف (300).' : 'الصنف ما اتحفظش. راجع الاسم والسعر.'); return }
    setF(null); load()
  }
  const toggle = async (it: any) => { await db.rpc('sharm_menu_set_available', { p_provider: sid, p_id: it.id, p_on: !it.available }); load() }
  const remove = async (it: any) => { await db.rpc('sharm_menu_delete', { p_provider: sid, p_id: it.id }); load() }
  const edit = (it: any) => { setMsg(''); setF({ id: it.id, section: it.section || '', name: it.name?.ar || '', name_en: it.name?.en || '', description: it.description?.ar || '', price: String(it.price), photo: it.photo || '', available: it.available }) }

  return (
    <div data-menu-editor className="flex flex-col gap-3">
      <div className="rounded-2xl bg-white px-4 py-3 text-sm leading-6">اكتب المنيو بتاعك هنا، والزبون يشوفه ويطلب منه على طول. <b>{items?.length || 0} صنف.</b></div>
      {!f && <button onClick={() => { setMsg(''); setF({ ...EMPTY, section: items?.[items.length - 1]?.section || '' }) }} className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A]"><Plus size={20} aria-hidden />ضيف صنف للمنيو</button>}

      {f && (
        <div className={`${CARD} flex flex-col gap-2.5`}>
          <h2 className="text-base font-bold">{f.id ? 'عدّل الصنف' : 'صنف جديد'}</h2>
          <label className="text-xs font-semibold text-[#55605A]">القسم
            <input list="menu-sections" value={f.section} onChange={(e) => setF({ ...f, section: e.target.value })} placeholder="مثلًا: مشروبات ساخنة" className={`${INPUT} mt-1`} />
            <datalist id="menu-sections">{known.map((s) => <option key={s} value={s} />)}</datalist>
          </label>
          <label className="text-xs font-semibold text-[#55605A]">اسم الصنف
            <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="مثلًا: كابتشينو" className={`${INPUT} mt-1`} />
          </label>
          <label className="text-xs font-semibold text-[#55605A]">الاسم بالإنجليزي (اختياري، للسياح)
            <input value={f.name_en} onChange={(e) => setF({ ...f, name_en: e.target.value })} placeholder="Cappuccino" dir="ltr" className={`${INPUT} mt-1`} />
          </label>
          <label className="text-xs font-semibold text-[#55605A]">الوصف (اختياري)
            <input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="الحجم أو المكونات" className={`${INPUT} mt-1`} />
          </label>
          <div className="flex items-end gap-2.5">
            <label className="flex-1 text-xs font-semibold text-[#55605A]">السعر بالجنيه
              <input value={f.price} onChange={(e) => setF({ ...f, price: e.target.value.replace(/[^0-9.,]/g, '') })} inputMode="decimal" dir="ltr" placeholder="0" className={`${INPUT} mt-1 text-center font-bold`} />
            </label>
            <button type="button" onClick={() => file.current?.click()} disabled={busy} className="flex h-12 items-center gap-2 rounded-xl border border-[#2B4521] px-3 text-sm font-bold text-[#2B4521] disabled:opacity-60">
              {f.photo ? <img src={photoUrl(f.photo)} alt="" className="h-9 w-9 rounded-lg object-cover" /> : <Camera size={18} aria-hidden />}{f.photo ? 'غيّر الصورة' : 'صورة'}
            </button>
            <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
          </div>
          <label className="flex min-h-[44px] items-center gap-2.5 text-sm font-semibold"><input type="checkbox" checked={f.available} onChange={(e) => setF({ ...f, available: e.target.checked })} className="h-6 w-6 accent-[#2B4521]" />متاح دلوقتي</label>
          {msg && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{msg}</p>}
          <div className="flex gap-2">
            <button onClick={save} disabled={busy} className="h-12 flex-[2] rounded-xl bg-[#2B4521] text-[15px] font-bold text-white disabled:opacity-60">{busy ? 'بنحفظ...' : 'احفظ الصنف'}</button>
            <button onClick={() => { setF(null); setMsg('') }} className="h-12 flex-1 rounded-xl border border-[#C9CFC6] bg-white text-[15px] font-semibold">رجوع</button>
          </div>
        </div>
      )}

      {!f && msg && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{msg}</p>}
      {items === null && <div className="h-32 animate-pulse rounded-2xl bg-white" />}
      {items?.length === 0 && !f && <p className={`${CARD} text-center text-sm leading-6 text-[#55605A]`}>المنيو لسه فاضي. ضيف أول صنف، وهيظهر للزباين في «مطاعم» أول ما المكان يبقى مفتوح.</p>}
      {groups.map(([sec, list]) => (
        <section key={sec}>
          <h2 className="mb-1.5 text-sm font-bold text-[#3F4A43]">{sec} · {list.length}</h2>
          <div className="divide-y divide-[#E4E7E2] rounded-2xl bg-white">
            {list.map((it) => (
              <div key={it.id} data-menu-item className={`flex items-center gap-3 px-3 py-2.5 ${it.available ? '' : 'opacity-55'}`}>
                {it.photo ? <img src={photoUrl(it.photo)} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-xl object-cover" /> : <span className="h-14 w-14 shrink-0 rounded-xl bg-[#F1F2EE]" />}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold leading-5">{pick(it.name, 'ar')}</div>
                  <div className="truncate text-xs text-[#55605A]">{[it.name?.en, it.description?.ar].filter(Boolean).join(' · ')}</div>
                  <div className="text-sm font-bold text-[#2B4521]">{money(it.price)}{!it.available && <span className="font-semibold text-[#7A3A05]"> · موقوف</span>}</div>
                </div>
                <input type="checkbox" checked={it.available} onChange={() => toggle(it)} aria-label="متاح" className="h-6 w-6 shrink-0 accent-[#2B4521]" />
                <button onClick={() => edit(it)} aria-label="عدّل" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#C9CFC6]"><Pencil size={17} aria-hidden /></button>
                <button onClick={() => remove(it)} aria-label="امسح" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#C9CFC6] text-[#8A1C1C]"><Trash2 size={17} aria-hidden /></button>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
