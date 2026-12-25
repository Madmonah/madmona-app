'use client'

// سطر في لوحة المحل والسواق: عليه كام لمضمونة دلوقتي. بيتحصّل بلينك دفع من مضمونة، مش من الزبون.
import { useEffect, useState } from 'react'
import { sharmAuth as db } from '@/lib/sharmAuth'

export default function CommissionDue({ id }: { id: string }) {
  const [due, setDue] = useState<{ currency: string; due: number }[]>([])
  useEffect(() => {
    if (!id) return
    const load = () => db.rpc('sharm_my_commission', { p_provider: id }).then(({ data }) => setDue((data as any[]) || []))
    load()
    const t = setInterval(load, 60000)
    return () => clearInterval(t)
  }, [id])
  if (!due.length) return null
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-sm shadow-[0_1px_6px_rgba(22,32,26,.08)]">
      <span>نسبة مضمونة المستحقة عليك. هيوصلك لينك الدفع من مضمونة.</span>
      <span className="whitespace-nowrap text-base font-bold" dir="ltr">{due.map((d) => `${Number(d.due).toFixed(2).replace(/\.00$/, '')} ${d.currency === 'USD' ? '$' : 'ج'}`).join(' + ')}</span>
    </div>
  )
}
