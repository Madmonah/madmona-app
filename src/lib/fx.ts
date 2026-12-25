// أسعار العملات مقابل الجنيه (على السيرفر بس).
// المصدر الأول: جدول أسعار البنك المركزي المصري الرسمي. العملات اللي البنك ما بينشرهاش (روبل، هريفنا، زلوتي، تنغي)
// بتتحسب من دولار البنك المركزي وسعر العملة عالميًا وبتتعلّم cross. لو موقع البنك ما ردّش بنرجع لآخر سعر
// رسمي محفوظ في القاعدة، ولو مفيش بنرجع لسعر السوق العالمي ونقول كده صريح في الواجهة.

export type FxRate = { buy: number; sell: number | null; via: 'cbe' | 'cross' | 'market' }
export type Fx = { source: 'cbe' | 'saved' | 'market' | 'none'; as_of: string | null; rates: Record<string, FxRate> }

const CBE_URL = 'https://www.cbe.org.eg/en/economic-research/statistics/cbe-exchange-rates'
const MARKET_URL = 'https://open.er-api.com/v6/latest/USD'
const CBE_NAMES: Record<string, string> = {
  'us dollar': 'USD', euro: 'EUR', 'pound sterling': 'GBP', 'canadian dollar': 'CAD', 'danish krone': 'DKK',
  'norwegian krone': 'NOK', 'swedish krona': 'SEK', 'swiss franc': 'CHF', 'japanese yen 100': 'JPY', 'saudi riyal': 'SAR',
  'kuwaiti dinar': 'KWD', 'uae dirham': 'AED', 'australian dollar': 'AUD', 'bahraini dinar': 'BHD', 'omani riyal': 'OMR',
  'qatari riyal': 'QAR', 'jordanian dinar': 'JOD', 'chinese yuan': 'CNY',
}
const CROSS = ['RUB', 'UAH', 'PLN', 'KZT']
const SB = process.env.NEXT_PUBLIC_SUPABASE_URL

export function parseCbe(html: string): { as_of: string | null; rates: Record<string, FxRate> } {
  const rates: Record<string, FxRate> = {}
  for (const row of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => c[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
    if (cells.length < 3) continue
    const code = CBE_NAMES[cells[0].toLowerCase()]
    const buy = Number(cells[1]), sell = Number(cells[2])
    if (!code || !(buy > 0)) continue
    const per = code === 'JPY' ? 100 : 1 // البنك بيسعّر الين لكل 100
    rates[code] = { buy: buy / per, sell: sell > 0 ? sell / per : null, via: 'cbe' }
  }
  const d = html.match(/Last Updated:\s*([^<]+)</i)
  return { as_of: d ? d[1].trim() : null, rates }
}

async function market(): Promise<Record<string, number> | null> {
  try {
    const r = await fetch(MARKET_URL, { cache: 'no-store', signal: AbortSignal.timeout(12000) })
    const j = r.ok ? await r.json() : null
    return j?.result === 'success' && j.rates?.EGP > 0 ? (j.rates as Record<string, number>) : null
  } catch { return null }
}

async function rpc(fn: string, key: string | undefined, body: unknown): Promise<any> {
  if (!SB || !key) return null
  try {
    const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(12000),
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
    return r.ok ? await r.json() : null
  } catch { return null }
}

export async function getFx(): Promise<Fx> {
  const world = await market()

  // 1) البنك المركزي
  try {
    const r = await fetch(CBE_URL, {
      cache: 'no-store', signal: AbortSignal.timeout(15000),
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'Accept-Language': 'en' },
    })
    if (r.ok) {
      const cbe = parseCbe(await r.text())
      const usd = cbe.rates.USD
      if (usd && Object.keys(cbe.rates).length >= 10) {
        if (world) for (const c of CROSS) if (world[c] > 0) cbe.rates[c] = { buy: usd.buy / world[c], sell: usd.sell ? usd.sell / world[c] : null, via: 'cross' }
        await rpc('sharm_fx_save', process.env.SUPABASE_SERVICE_ROLE_KEY, { p_rates: cbe.rates, p_as_of: cbe.as_of })
        return { source: 'cbe', as_of: cbe.as_of, rates: cbe.rates }
      }
    }
  } catch {}

  // 2) آخر سعر رسمي محفوظ
  const saved = await rpc('sharm_fx', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {})
  if (saved?.rates?.USD) return { source: 'saved', as_of: saved.as_of ?? null, rates: saved.rates }

  // 3) سعر السوق العالمي
  if (world) {
    const rates: Record<string, FxRate> = {}
    for (const c of [...Object.values(CBE_NAMES), ...CROSS]) if (world[c] > 0) rates[c] = { buy: world.EGP / world[c], sell: null, via: 'market' }
    return { source: 'market', as_of: null, rates }
  }
  return { source: 'none', as_of: null, rates: {} }
}
