// One-off patch (kept for the record): cafe/restaurant vouchers and paying with them inside the app.
//  - customer: voucher shelf on the place's menu page, "pay with the voucher" at checkout, vouchers in "My orders";
//  - owner: a vouchers tab on the dashboard; order cards show what the voucher paid and what is left in cash;
//  - writes sharm/db/035b_voucher_events.sql (the admin activity text for vouchers, built from the 033 function).
import { readFileSync, writeFileSync } from 'node:fs'
const ROOT = 'E:/madmona-app/'
let ok = true
const edit = (file, pairs) => {
  let s = readFileSync(ROOT + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of pairs) { if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, '->', a.slice(0, 70)) } else s = s.replace(a, () => b) }
  writeFileSync(ROOT + file, s)
}
edit('src/components/sharm/MartClient.tsx', [
  ["import { remember } from './my'\n", "import { remember } from './my'\nimport VoucherShelf, { type ActiveVoucher } from './Vouchers'\n"],
  ["  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null)\n", "  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null)\n  const [voucher, setVoucher] = useState<ActiveVoucher | null>(null) // فوتشر شغال عند المكان ده\n  const [useV, setUseV] = useState(true)\n"],
  ["    setStore(s); setMenu(null); setCart({}); setStep('menu')\n", "    setStore(s); setMenu(null); setCart({}); setStep('menu'); setVoucher(null); setUseV(true)\n"],
  ["  const grand = total + fee\n", "  const grand = total + fee\n  // الفوتشر بيغطي الأصناف، وتوصيل المكان لو هو اللي بيوصّل. أجرة سواق مضمونة كاش.\n  const vpay = voucher && useV ? Math.min(voucher.balance, total + (madmona ? 0 : fee)) : 0\n  const due = grand - vpay\n"],
  ["p_lat: loc?.lat ?? null, p_lng: loc?.lng ?? null,\n    })", "p_lat: loc?.lat ?? null, p_lng: loc?.lng ?? null,\n      p_voucher: vpay > 0 ? voucher!.code : null,\n    })"],
  ["m.includes('store_closed') ? t('closed_now') : t('err_generic')", "m.includes('store_closed') ? t('closed_now') : m.includes('voucher_not_valid') ? t('voucher_bad') : t('err_generic')"],
  ["          {store && !store.is_available && <p className=\"rounded-xl bg-[#FDE7D3] px-4 py-2 text-sm font-bold text-[#7A3A05]\">{t('closed_now')}</p>}\n", "          {store && !store.is_available && <p className=\"rounded-xl bg-[#FDE7D3] px-4 py-2 text-sm font-bold text-[#7A3A05]\">{t('closed_now')}</p>}\n          {store && kind === 'food' && <VoucherShelf storeId={store.id} t={t} lang={lang} onActive={setVoucher} />}\n"],
  ["            {fx.eq(grand) && <div className=\"text-end text-xs text-[#55605A]\">{fx.eq(grand)}</div>}\n", `            {fx.eq(grand) && <div className="text-end text-xs text-[#55605A]">{fx.eq(grand)}</div>}
            {voucher && (
              <label data-voucher-pay className="mt-2 flex min-h-[44px] items-center gap-2.5 border-t border-[#E4E7E2] pt-2 text-sm font-semibold">
                <input type="checkbox" checked={useV} onChange={(e) => setUseV(e.target.checked)} className="h-6 w-6 accent-[#2B4521]" />
                <span className="flex-1">{t('pay_with_voucher')} · {t('voucher_balance')} {money(voucher.balance)}</span>
              </label>
            )}
            {vpay > 0 && (
              <>
                <div className="flex items-center justify-between text-sm text-[#2B4521]"><span>{t('paid_by_voucher')}</span><span className="font-semibold">− {money(vpay)}</span></div>
                <div className="flex items-center justify-between text-base font-bold"><span>{t('cash_due')}</span><span data-cash-due>{money(due)}</span></div>
              </>
            )}
`],
  ["`${t('place_order')} · ${money(grand)}`", "`${t('place_order')} · ${money(due)}`"],
])
edit('src/components/sharm/Activity.tsx', [[
  "            {fx.eq(o.total) && <div className=\"text-end text-xs text-[#55605A]\">{fx.eq(o.total)}</div>}\n",
  `            {fx.eq(o.total) && <div className="text-end text-xs text-[#55605A]">{fx.eq(o.total)}</div>}
            {Number(o.paid_voucher) > 0 && (
              <>
                <div className="flex justify-between text-[#2B4521]"><span>{t('paid_by_voucher')}</span><span className="font-semibold">− {money(o.paid_voucher)}</span></div>
                <div className="flex justify-between text-base font-bold"><span>{t('cash_due')}</span><span data-cash-due>{money(o.cash_due)}</span></div>
              </>
            )}
`]])
edit('src/components/sharm/StoreClient.tsx', [
  ["import MenuEditor from './MenuEditor'\n", "import MenuEditor from './MenuEditor'\nimport VoucherDesk from './VoucherDesk'\n"],
  ["useState<'orders' | 'catalog'>('orders')", "useState<'orders' | 'catalog' | 'vouchers'>('orders')"],
  [">{hasMenu ? 'المنيو' : 'أصنافي وأسعاري'}</button>\n", ">{hasMenu ? 'المنيو' : 'أصنافي وأسعاري'}</button>\n        {hasMenu && <button onClick={() => setTab('vouchers')} className={`h-11 flex-1 rounded-xl text-sm font-bold ${tab === 'vouchers' ? 'bg-white text-[#2B4521]' : 'text-[#3F4A43]'}`}>الفوتشرات</button>}\n"],
  ["      {tab === 'catalog' && hasMenu && <MenuEditor sid={sid} />}\n", "      {tab === 'catalog' && hasMenu && <MenuEditor sid={sid} />}\n      {tab === 'vouchers' && hasMenu && <VoucherDesk sid={sid} />}\n"],
  ["<div className=\"flex items-center justify-between\"><span className=\"text-sm\">هتحصّل كاش</span><span className=\"text-xl font-bold\">{money(o.items_total)}</span></div>",
   "{Number(o.paid_voucher) > 0\n                ? <><div className=\"flex items-center justify-between text-sm\"><span>قيمة الأصناف</span><span className=\"font-bold\">{money(o.items_total)}</span></div><div className=\"flex items-center justify-between text-sm text-[#2B4521]\"><span>مدفوع من فوتشر الزبون</span><span className=\"font-bold\">− {money(o.paid_voucher)}</span></div><div className=\"flex items-center justify-between\"><span className=\"text-sm\">هتحصّل كاش</span><span className=\"text-xl font-bold\" data-store-cash>{money(Number(o.items_total) + (o.delivery_mode === 'madmona' ? 0 : Number(o.delivery_fee)) - Number(o.paid_voucher))}</span></div></>\n                : <div className=\"flex items-center justify-between\"><span className=\"text-sm\">هتحصّل كاش</span><span className=\"text-xl font-bold\">{money(o.items_total)}</span></div>}"],
])
edit('src/components/sharm/OrdersClient.tsx', [
  ["import { OrderCard, RideCard, RentalCard } from './Activity'\n", "import { OrderCard, RideCard, RentalCard } from './Activity'\nimport { VoucherCard, loadVouchers } from './Vouchers'\n"],
  ["  const [busy, setBusy] = useState(false)\n", "  const [busy, setBusy] = useState(false)\n  const [vouchers, setVouchers] = useState<any[]>([])\n"],
  ["  const load = useCallback(async () => { const d = await loadActivity(); if (d) setA(d); setReady(true) }, [])", "  const load = useCallback(async () => { const [d, v] = await Promise.all([loadActivity(), loadVouchers()]); if (d) setA(d); setVouchers(v.filter((x) => x.status !== 'cancelled')); setReady(true) }, [])"],
  ["      <section className=\"mt-1 flex flex-col gap-2.5 rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]\">\n        <h2 className=\"text-base font-bold\">{t('find_order')}</h2>", "      {vouchers.length > 0 && <h2 className=\"mt-1 text-base font-bold\">{t('my_vouchers')}</h2>}\n      {vouchers.map((v) => <VoucherCard key={v.code} v={v} t={t} lang={lang} link />)}\n\n      <section className=\"mt-1 flex flex-col gap-2.5 rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]\">\n        <h2 className=\"text-base font-bold\">{t('find_order')}</h2>"],
])

// admin activity text for vouchers: the 033 function with one more branch
{
  const src = readFileSync(ROOT + 'sharm/db/033_admin_activity_traffic.sql', 'utf8').replace(/\r\n/g, '\n')
  const a = src.indexOf('create or replace function sharm.event_text('), b = src.indexOf('end $$;', a) + 'end $$;'.length
  let fn = src.slice(a, b)
  const tail = "  end if;\n  return null;\nend $$;"
  if (a < 0 || !fn.endsWith(tail)) { ok = false; console.log('event_text not found in 033') }
  else {
    fn = fn.slice(0, -tail.length) + `  elsif k like 'voucher%' then
    select to_jsonb(v) into j from vouchers v where id = p_ref;
    if j is null then return null; end if;
    return jsonb_build_object(
      'title', case when k = 'voucher_new' then 'طلب فوتشر #' || (j ->> 'code') || ' · ' || (j ->> 'price') || ' ج'
                    else 'فوتشر #' || (j ->> 'code') || ': ' || case st when 'active' then 'شغال (اتفعّل أو رجعله رصيد)' when 'used' then 'رصيده خلص' when 'cancelled' then 'اتلغى' else st end end,
      'body', concat_ws(' · ', j ->> 'customer_name', j ->> 'customer_phone', (select name ->> 'ar' from providers where id = (j ->> 'provider_id')::uuid), 'الرصيد ' || (j ->> 'balance')));
` + tail
    writeFileSync(ROOT + 'sharm/db/035b_voucher_events.sql', '-- 035b: نص حركة الفوتشرات في سجل الأدمن (دالة 033 + فرع الفوتشر). الملف ده متولّد من patch_vouchers_ui.mjs.\n' + fn + '\n')
  }
}
console.log('all ok:', ok)
