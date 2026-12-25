'use client'

// الأفاتار: صورة مقدم الخدمة لو رفعها، وإلا أول حرف من اسمه في دايرة. بيتستخدم في الكروت وكعلامة على الخريطة.
import { useRef, useState } from 'react'
import { sharmAuth as db } from '@/lib/sharmAuth'

export const avatarUrl = (path?: string | null) => (path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${path}` : null)
const initial = (name?: string | null) => (name || '').trim().charAt(0) || '•'
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as any)[c])

/** علامة أفاتار للخريطة (HTML لـ Leaflet divIcon). */
export function avatarPin(name: string | null | undefined, path: string | null | undefined, ring = '#FA8125', size = 40, glyph?: string) {
  const url = avatarUrl(path)
  const bg = url ? `background:#2B4521 url('${esc(url)}') center/cover` : 'background:#2B4521'
  return `<div style="width:${size}px;height:${size}px;border-radius:50%;border:3px solid ${ring};box-shadow:0 2px 6px rgba(0,0,0,.35);${bg};color:#fff;display:flex;align-items:center;justify-content:center;font:700 ${Math.round(size * 0.42)}px 'IBM Plex Sans Arabic',sans-serif">${url ? '' : esc(glyph || initial(name))}</div>`
}

export function Avatar({ name, path, size = 44 }: { name?: string | null; path?: string | null; size?: number }) {
  const url = avatarUrl(path)
  return url
    ? <img src={url} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    : <span className="flex shrink-0 items-center justify-center rounded-full bg-[#2B4521] font-bold text-white" style={{ width: size, height: size, fontSize: size * 0.42 }}>{initial(name)}</span>
}

/** صف في لوحة مقدم الخدمة يرفع منه صورته اللي الزبون بيشوفها. */
export function AvatarPicker({ id, name, path, onChange }: { id: string; name?: string | null; path?: string | null; onChange: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const pick = async (file?: File) => {
    if (!file || !id) return
    setBusy(true); setErr('')
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
    const p = `${id}/avatar-${Date.now()}.${ext}`
    const up = await db.storage.from('avatars').upload(p, file, { upsert: true, contentType: file.type || undefined })
    const reg = up.error ? null : await db.rpc('sharm_set_avatar', { p_provider: id, p_path: p })
    setBusy(false)
    if (up.error || reg?.error) setErr('الصورة ما اترفعتش. جرّب صورة JPG أو PNG أصغر من 3 ميجا.'); else onChange()
  }
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_1px_6px_rgba(22,32,26,.08)]">
      <Avatar name={name} path={path} size={48} />
      <div className="min-w-0 flex-1 text-sm leading-5"><div className="font-bold">صورتك</div><div className="text-xs text-[#55605A]">{err || 'الزبون بيشوفها مع اسمك وعربيتك.'}</div></div>
      <button onClick={() => input.current?.click()} disabled={busy} className="h-10 rounded-xl border border-[#2B4521] px-3 text-sm font-bold text-[#2B4521] disabled:opacity-60">{busy ? 'بترفع...' : path ? 'غيّرها' : 'ارفع صورة'}</button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
    </div>
  )
}
