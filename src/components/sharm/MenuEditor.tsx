'use client'

// منيو الكافيه أو المطعم من لوحة صاحبه، بطريقتين:
//  - «أصناف جاهزة»: الأصناف المعروفة (قهوة، مشروبات ساخنة وباردة، عصائر، حلويات...) جاهزة ومترجمة. يكتب السعر بس والصنف يظهر للزبون.
//  - «المنيو بتاعي»: كل اللي في المنيو. يعدّل أي صنف (الاسم، الوصف، السعر، الصورة)، يوقفه أو يمسحه، ويضيف أصناف من عنده.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Camera, Pencil, Trash2 } from 'lucide-react'
import { pick } from '@/lib/sharm'
import { sharmAuth as db } from '@/lib/sharmAuth'

const CARD = 'rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]'
const INPUT = 'h-12 w-full rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none'
const photoUrl = (path: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/listings/${path}`
const EMPTY = { id: '', section: '', name: '', name_en: '', description: '', price: '', photo: '', available: true }
const money = (n: any) => `${Number(n || 0).toFixed(2).replace(/\.00$/, '')} ج`

export default function MenuEditor({ sid, kind }: { sid: string; kind?: string }) {
  const [mode, setMode] = useState<'ready' | 'mine'>('mine')
  const [items, setItems] = useState<any[] | null>(null)
  const [ready, setReady] = useState<any[] | null>(null)
  const [prices, setPrices] = useState<Record<string, string>>({})
  const [q, setQ] = useState('')
  const [grp, setGrp] = useState('')
  const [f, setF] = useState<typeof EMPTY | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const first = useRef(true)

  const load = useCallback(async () => {
    const [mine, tpl] = await Promise.all([db.rpc('sharm_menu_mine', { p_provider: sid }), db.rpc('sharm_menu_template', { p_provider: sid })])
    if (mine.error) { setMsg(mine.error.message); setItems([]); return }
    const list = (mine.data as any[]) || []
    setItems(list)
    const secs = (tpl.data as any[]) || []
    setReady(secs)
    const p: Record<string, string> = {}
    secs.forEach((s) => s.items.forEach((x: any) => { if (x.price != null) p[x.id] = String(x.price) }))
    setPrices(p)
    // منيو فاضي: نبدأه من الأصناف الجاهزة
    if (first.current) { first.current = false; if (!list.length && secs.length) setMode('ready') }
  }, [sid])
  useEffect(() => { first.current = true; setItems(null); setReady(null); setF(null); setGrp(''); load() }, [load])

  const groups = useMemo(() => {
    const g: Record<string, any[]> = {}
    for (const it of items || []) (g[it.section || 'أصناف تانية'] ||= []).push(it)
    return Object.entries(g)
  }, [items])
  const known = useMemo(() => Array.from(new Set([...(items || []).map((i) => i.section).filter(Boolean), ...(ready || []).map((s) => s.name?.ar)])), [items, ready])
  // أنواع المطابخ، وجنب كل نوع عدد الأصناف اللي صاحب المكان مسعّرها منه
  const tplGroups = useMemo(() => {
    const m = new Map<string, { code: string; name: string; n: number }>()
    for (const s of ready || []) {
      const g = m.get(s.group) || { code: s.group, name: s.group_name, n: 0 }
      g.n += s.items.filter((x: any) => x.price != null && x.available).length
      m.set(s.group, g)
    }
    return Array.from(m.values())
  }, [ready])
  // بنفتح على النوع اللي هو شغال منه فعلًا، ولو لسه: الكافيه على المشروبات والمطعم على أول مطبخ
  useEffect(() => {
    if (!tplGroups.length || tplGroups.some((g) => g.code === grp)) return
    const used = [...tplGroups].sort((a, b) => b.n - a.n)[0]
    setGrp(used.n > 0 ? used.code : (kind === 'cafe' ? tplGroups.find((g) => g.code === 'cafe') : tplGroups.find((g) => g.code !== 'cafe'))?.code || tplGroups[0].code)
  }, [tplGroups, grp, kind])
  const shownReady = useMemo(() => {
    const w = q.trim().toLowerCase()
    if (!w) return (ready || []).filter((s) => s.group === grp)
    return (ready || []).map((s) => ({ ...s, items: s.items.filter((x: any) => `${x.name?.ar} ${x.name?.en}`.toLowerCase().includes(w)) })).filter((s) => s.items.length)
  }, [ready, q, grp])
  const picked = (ready || []).reduce((a, s) => a + s.items.filter((x: any) => x.price != null && x.available).length, 0)

  const setReadyPrice = async (it: any, raw: string, available: boolean) => {
    const price = raw.trim() === '' ? null : Number(raw.replace(',', '.'))
    if (price !== null && (!isFinite(price) || price <= 0)) { setMsg('اكتب السعر رقم صحيح.'); return }
    setMsg('')
    const { error } = await db.rpc('sharm_menu_template_set', { p_provider: sid, p_template: it.id, p_price: price, p_available: available })
    if (error) { setMsg('السعر ما اتحفظش. جرّب تاني.'); return }
    load()
  }

  const upload = async (picked2?: File) => {
    if (!picked2 || !f) return
    setBusy(true); setMsg('')
    const ext = (picked2.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
    const path = `${sid}/menu-${Date.now()}.${ext}`
    const up = await db.storage.from('listings').upload(path, picked2, { upsert: true, contentType: picked2.type || undefined })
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
  const edit = (it: any) => { setMsg(''); setMode('mine'); setF({ id: it.id, section: it.section || '', name: it.name?.ar || '', name_en: it.name?.en || '', description: it.description?.ar || '', price: String(it.price), photo: it.photo || '', available: it.available }) }
  const live = (items || []).filter((i) => i.section != null || i.available)

  return (
    <div data-menu-editor className="flex flex-col gap-3">
      <div className="flex gap-1 rounded-2xl bg-[#E9E9E2] p-1">
        <button onClick={() => { setMode('ready'); setF(null) }} className={`h-11 flex-1 rounded-xl text-sm font-bold ${mode === 'ready' ? 'bg-white text-[#2B4521]' : 'text-[#3F4A43]'}`}>أصناف جاهزة</button>
        <button onClick={() => setMode('mine')} className={`h-11 flex-1 rounded-xl text-sm font-bold ${mode === 'mine' ? 'bg-white text-[#2B4521]' : 'text-[#3F4A43]'}`}>المنيو بتاعي ({live.length})</button>
      </div>
      {msg && !f && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{msg}</p>}

      {mode === 'ready' && (
        <>
          <div className="rounded-2xl bg-white px-4 py-3 text-sm leading-6">الأصناف المعروفة جاهزة ومترجمة للسياح. اختار نوع الأكل، واكتب سعر الصنف اللي عندك بس، وهو يظهر للزبون. امسح السعر عشان تشيله. <b>اخترت {picked} صنف.</b> أي صنف تقدر تعدّل اسمه وتضيفله صورة من «المنيو بتاعي».</div>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="دوّر على صنف" aria-label="بحث" className="h-12 rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none" />
          {!q.trim() && tplGroups.length > 1 && (
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {tplGroups.map((g) => (
                <button key={g.code} type="button" data-ready-group={g.code} aria-pressed={g.code === grp} onClick={() => setGrp(g.code)}
                  className={`h-11 shrink-0 rounded-full px-4 text-sm font-bold ${g.code === grp ? 'bg-[#2B4521] text-white' : 'bg-white text-[#2B4521]'}`}>{g.name}{g.n ? ` · ${g.n}` : ''}</button>
              ))}
            </div>
          )}
          {ready === null && <div className="h-40 animate-pulse rounded-2xl bg-white" />}
          {ready !== null && q.trim() && shownReady.length === 0 && <p className="rounded-2xl bg-white px-4 py-3 text-sm text-[#55605A]">مفيش صنف جاهز بالاسم ده. ضيفه من «المنيو بتاعي» بزرار «ضيف صنف من عندك».</p>}
          {shownReady.map((s: any) => (
            <section key={s.code}>
              <h2 className="mb-1.5 text-sm font-bold text-[#3F4A43]">{s.name?.ar} · {s.items.length}</h2>
              <div className="divide-y divide-[#E4E7E2] rounded-2xl bg-white">
                {s.items.map((it: any) => {
                  const has = it.price != null
                  return (
                    <div key={it.id} data-ready-item className="flex items-center gap-3 px-3 py-2.5">
                      <input type="checkbox" checked={has && it.available} disabled={!has} onChange={(e) => setReadyPrice(it, prices[it.id] || '', e.target.checked)} aria-label="متاح" className="h-6 w-6 shrink-0 accent-[#2B4521]" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold leading-5">{it.name?.ar}</div>
                        <div className="truncate text-xs text-[#55605A]" dir="ltr">{it.name?.en}</div>
                      </div>
                      <input value={prices[it.id] ?? ''} onChange={(e) => setPrices({ ...prices, [it.id]: e.target.value.replace(/[^0-9.,]/g, '') })}
                        onBlur={(e) => { if ((e.target.value.trim() || null) !== (it.price != null ? String(it.price) : null)) setReadyPrice(it, e.target.value, true) }}
                        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
                        placeholder="السعر" inputMode="decimal" dir="ltr" aria-label={`سعر ${it.name?.ar}`}
                        className={`h-11 w-24 rounded-xl border px-2 text-center text-[15px] font-bold outline-none ${has ? 'border-[#2B4521] bg-[#F1F5EE]' : 'border-[#C9CFC6] bg-white'}`} />
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </>
      )}

      {mode === 'mine' && (
        <>
          {!f && <button onClick={() => { setMsg(''); setF({ ...EMPTY, section: live[live.length - 1]?.section || '' }) }} className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A]"><Plus size={20} aria-hidden />ضيف صنف من عندك</button>}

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

          {items === null && <div className="h-32 animate-pulse rounded-2xl bg-white" />}
          {items !== null && live.length === 0 && !f && <p className={`${CARD} text-center text-sm leading-6 text-[#55605A]`}>المنيو لسه فاضي. ابدأ من «أصناف جاهزة» واكتب الأسعار، أو ضيف صنف من عندك.</p>}
          {groups.map(([sec, list]) => {
            const rows = list.filter((it) => it.section != null || it.available)
            if (!rows.length) return null
            return (
              <section key={sec}>
                <h2 className="mb-1.5 text-sm font-bold text-[#3F4A43]">{sec} · {rows.length}</h2>
                <div className="divide-y divide-[#E4E7E2] rounded-2xl bg-white">
                  {rows.map((it) => (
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
            )
          })}
        </>
      )}
    </div>
  )
}
