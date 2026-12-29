// Where the numbers come from: the exchanges, agencies and fund companies themselves, and Yahoo for prices. All free, no key.
// Each function returns null (or skips the item) when the source cannot be reached, so one dead site never stops the week.
import { execFile } from 'node:child_process'
import { inflateRawSync } from 'node:zlib'

const UA = { 'User-Agent': 'Mozilla/5.0', Accept: '*/*' }
const MOCK = process.env.WEEKLY_MOCK // tests point every request at a local server
const where = (url) => (MOCK ? `${MOCK}/${url.replace(/^https?:\/\//, '')}` : url)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// Some sites turn away Node's own connection but accept curl, which Windows 10+ and macOS both ship with.
const curl = (url, headers) => new Promise((ok) => execFile('curl', ['-sSL', '-m', '40', ...Object.entries(headers).flatMap(([k, v]) => ['-H', `${k}: ${v}`]), '-w', '\n%{http_code}', url], { maxBuffer: 64e6, windowsHide: true, encoding: 'buffer' }, (err, out) => {
  if (err || !out?.length) return ok({ status: 0 })
  const i = out.lastIndexOf(10); ok({ status: +out.toString('latin1', i + 1), body: out.subarray(0, i) })
}))

const rest = new Map() // site -> when it may be asked again, after it said "too many requests"
/** How many times one address may be put off that way, ten seconds longer each time. A run that nobody waits for can take more. */
export const patience = { busy: 6 }
/** Site -> the last status it was given up on, 0 for no answer at all. Shown in the terminal, so that a failure explains itself. */
export const refused = new Map()
/** What is behind an address: null when nobody answers, undefined when there is no such page (404). */
const get = async (url, tries, read, cut, more) => {
  const u = where(url), host = new URL(url).host, headers = { ...UA, ...more }
  let status = 0
  for (let i = 0, busy = 0; i < tries;) {
    const pause = (rest.get(host) ?? 0) - Date.now(); if (pause > 0) await wait(pause)
    status = 0
    try {
      const r = await fetch(u, { headers, signal: AbortSignal.timeout(30000) }); status = r.status
      if (r.ok) return await read(r)
    } catch { /* try the other way */ }
    if (status !== 404 && !MOCK) { const c = await curl(u, headers); if (c.status === 200) return cut(c.body); status = c.status || status }
    if (status === 404) return undefined
    if (status === 429 && busy < patience.busy) { rest.set(host, Math.max(rest.get(host) ?? 0, Date.now() + 10000 * ++busy)); continue } // everyone who asks this site waits
    if (++i < tries) await wait(700 * 2 ** i)
  }
  refused.set(host, status); return null
}
export const text = (url, { tries = 3, headers } = {}) => get(url, tries, (r) => r.text(), (b) => b.toString('utf8'), headers)
const bytes = (url, { tries = 3 } = {}) => get(url, tries, async (r) => Buffer.from(await r.arrayBuffer()), (b) => b)

/** Run jobs a few at a time. */
export const pool = async (items, size, job) => {
  let i = 0; const out = new Array(items.length)
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await job(items[k], k) } }))
  return out
}

export const csv = (t) => {
  const rows = []; let row = [], cell = '', q = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows
}
export const table = (t) => { const [head, ...rows] = csv(t); return rows.filter((r) => r.length >= head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]]))) }

// ---- Nasdaq: every stock listed in the US, with its market value and industry ------------------------------------

const SITE = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', Accept: 'application/json, text/plain, */*', 'Accept-Language': 'en-US,en;q=0.9', Origin: 'https://www.nasdaq.com', Referer: 'https://www.nasdaq.com/' }
const nasdaq = async (path) => { try { return JSON.parse(await text(`https://api.nasdaq.com/api/${path}`, { headers: SITE })).data } catch { return null } }
const yahooName = (s) => s.trim().toUpperCase().replace(/[/.]/g, '-') // BRK/B -> BRK-B
/**
 * When companies report next, from Nasdaq's calendar, one weekday at a time: {d: {day: 'JEF> STZ< ...'}, to: the last day that has anyone on it}, or null. '<' before the open, '>' after the close, where it says so.
 * Until a company confirms a date, it is an estimate from earlier years; the calendar runs some seven weeks ahead.
 */
export const earnings = async (days) => {
  const got = await pool(days, 4, async (d) => [d, ((await nasdaq(`calendar/earnings?date=${d}`))?.rows ?? []).map((r) => [yahooName(r.symbol), /pre-market/.test(r.time) ? '<' : /after-hours/.test(r.time) ? '>' : ''])])
  const seen = new Set(), out = {}; for (const [d, l] of got) { const n = l.filter(([s]) => !seen.has(s) && seen.add(s)).map((q) => q.join('')).sort(); if (n.length) out[d] = n.join(' ') } // the first date of each counts
  const all = Object.keys(out); return all.length ? { d: out, to: all.at(-1) } : null
}
/** Common stock, ADRs and partnership units; not preferreds, notes, warrants, rights, units, blank-check companies or funds. */
const isStock = (r) => {
  const n = r.name.toLowerCase(), i = (r.industry ?? '').toLowerCase(), adr = /american deposit[ao]ry/.test(n)
  if (!/^[A-Z]{1,5}([./][A-Z])?$/.test(r.symbol.trim())) return false
  if (/preferred|warrant|debenture|subordinated|\b(notes?|bonds?|zones|etf|etn|fund)\b|exchange traded|\bacquisition corp/.test(n)) return false
  if (!adr && (/\brights?\b/.test(n) || (/\bunits?\b/.test(n) && !/(common|partnership|lp|class a) units|limited partner|l\.p\.\s+units/.test(n)))) return false
  return !/blank check|trusts except educational|mutual fund/.test(i)
}
/** [{s, name, sector, industry, cap, stock}, ...] for everything on the NYSE, Nasdaq and NYSE American, or null */
export const listed = async () => {
  const rows = (await nasdaq('screener/stocks?tableonly=true&download=true'))?.rows; if (!(rows?.length > 3000)) return null
  const tidy = (x) => (x ?? '').replace(/\s+/g, ' ').trim()
  return rows.map((r) => ({ s: yahooName(r.symbol), name: tidy(r.name), sector: tidy(r.sector), industry: tidy(r.industry), cap: Math.round(+String(r.marketCap).replace(/,/g, '')) || 0, stock: isStock(r) }))
}
/** Symbols in the Nasdaq 100, or null */
export const nasdaq100 = async () => { const rows = (await nasdaq('quote/list-type/nasdaq100'))?.data?.rows; return rows?.length > 95 ? rows.map((r) => yahooName(r.symbol)) : null }

// ---- SEC: revenue as the companies filed it --------------------------------------------------------------------------

/** The SEC wants a contact address with every request and turns away GitHub's no-reply ones. The user picks it and sets SEC_CONTACT; without it the SEC is not asked. */
export const contact = () => { const mail = (process.env.SEC_CONTACT ?? '').trim(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) && !/github/i.test(mail) ? mail : null }
// Total revenue first: for landlords, insurers and power companies the "contract" tags cover only a small part of it.
const REVENUE = ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'RevenuesNetOfInterestExpense']
const apart = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
/** One company, one tag. facts: [[start, end, value], ...] of quarters and full years. The latest quarter against the same one a year before. */
export const growth = (facts, day) => {
  const q = new Map(), years = []; for (const [a, b, v] of facts) { const n = apart(a, b); if (n >= 70 && n <= 120) q.set(b, [a, b, v]); else if (n >= 330 && n <= 400) years.push([a, b, v]) }
  // nobody files a fourth quarter by itself: it is the year minus the other three
  for (const [a, b, v] of years) { if (q.has(b)) continue; const p = [...q.values()].filter((x) => apart(a, x[0]) >= -7 && apart(x[1], b) >= 60).sort((x, y) => (x[1] < y[1] ? -1 : 1)); if (p.length === 3 && apart(p[2][1], b) <= 120) q.set(b, [p[2][1], b, v - p[0][2] - p[1][2] - p[2][2], 1]) }
  const l = [...q.values()].filter((x) => x[1] <= day && x[2] > 0).sort((x, y) => (x[1] < y[1] ? 1 : -1)), now = l[0]; if (!now || apart(now[1], day) > 200) return null
  const was = l.find((x) => Math.abs(apart(x[1], `${+now[1].slice(0, 4) - 1}${now[1].slice(4)}`)) < 20); return was ? { end: now[1], yoy: Math.round(100 * (now[2] / was[2] - 1)), q: now[1].slice(0, 7), derived: !!(now[3] || was[3]) } : null
}
/** Map symbol -> {yoy, q}, or null. The SEC publishes one table per tag and period with every company in it. */
export const revenue = async (day) => {
  const mail = contact(); if (!mail) return null
  const ME = { 'User-Agent': `weekly_dashboard ${mail}` }; let who; try { who = Object.values(JSON.parse(await text('https://www.sec.gov/files/company_tickers.json', { headers: ME }))) } catch { return null }
  const y = +day.slice(0, 4), now = 4 * y + Math.ceil(+day.slice(5, 7) / 3) - 1, periods = [y, y - 1, y - 2].map((n) => `CY${n}`)
  for (let k = 0; k < 10; k++) periods.push(`CY${Math.floor((now - k) / 4)}Q${((now - k) % 4) + 1}`)
  const facts = new Map(); let got = 0
  // two at a time with a breath in between: the SEC allows ten requests a second
  await pool(REVENUE.flatMap((t, i) => periods.map((p) => [t, i, p])), 2, async ([tag, i, p]) => {
    await wait(MOCK ? 0 : 150); const t = await text(`https://data.sec.gov/api/xbrl/frames/us-gaap/${tag}/USD/${p}.json`, { headers: ME }); if (!t) return // a period that has only begun has no table yet
    try { for (const r of JSON.parse(t).data) { const c = facts.get(r.cik) ?? facts.set(r.cik, [[], [], [], []]).get(r.cik); c[i].push([r.start, r.end, r.val]) } got++ } catch { /* not a table */ }
  })
  if (got < 30) return null
  const out = new Map()
  for (const { ticker, cik_str: c } of who) { if (!facts.has(c)) continue; let best = null; for (const f of facts.get(c)) { const g = growth(f, day); if (g && (!best || g.end > best.end)) best = g } if (best) out.set(ticker, { yoy: best.yoy, q: best.q }) }
  return out
}

// ---- Yahoo daily bars -------------------------------------------------------------------------------

const zones = new Map(), dayAt = new Map() // every stock carries the same few hundred time stamps
const localDay = (sec, tz) => {
  const k = tz + sec; let d = dayAt.get(k); if (d) return d
  let f = zones.get(tz); if (!f) zones.set(tz, (f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })))
  dayAt.set(k, (d = f.format(sec * 1000))); return d
}
export const readYahoo = (t) => {
  let r; try { r = JSON.parse(t).chart.result?.[0] } catch { return null }
  if (!r?.timestamp) return null
  const q = r.indicators.quote[0], adj = r.indicators.adjclose?.[0]?.adjclose ?? q.close, tz = r.meta.exchangeTimezoneName || 'America/New_York', o = { d: [], o: [], h: [], l: [], c: [], a: [], v: [] }
  r.timestamp.forEach((s, i) => {
    const c = q.close[i]; if (c == null) return
    const d = localDay(s, tz); if (o.d.length && o.d[o.d.length - 1] >= d) { if (o.d[o.d.length - 1] > d) return; for (const x of Object.values(o)) x.pop() }
    const k = q.open[i] ?? c // for some hours after the close, Yahoo's high and low can lack the opening trade
    o.d.push(d); o.o.push(k); o.h.push(Math.max(q.high[i] ?? c, k, c)); o.l.push(Math.min(q.low[i] ?? c, k, c)); o.c.push(c); o.a.push(adj[i] ?? c); o.v.push(q.volume[i] ?? NaN)
  })
  o.x = r.meta.exchangeName; return o.d.length ? o : null
}
const SECONDS = { '60m': 3600, '5m': 300 }
/**
 * One symbol's bars inside the day, regular hours only: Map day -> [[high, low, volume], ...]. Yahoo keeps hourly bars for two years and five-minute bars for 60 days.
 * Where Yahoo has lost a bar, the next one often carries the volume of the whole day so far. What came before is taken off it again.
 */
export const intraday = async (symbol, interval, range) => readIntraday(await text(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}&includePrePost=false`), SECONDS[interval])
export const readIntraday = (t, seconds) => {
  const out = new Map(); let r, last = 0, sum = 0; try { r = JSON.parse(t).chart.result?.[0] } catch { return null }
  const q = r?.indicators?.quote?.[0]; r?.timestamp?.forEach((s, i) => {
    if (q.high[i] == null || q.low[i] == null || !q.volume[i]) return
    const d = localDay(s, 'America/New_York'); let v = q.volume[i]; if (!out.has(d)) { out.set(d, []); sum = 0 } else if (s - last > 1.5 * seconds && v > sum) v -= sum
    out.get(d).push([q.high[i], q.low[i], v]); sum += v; last = s
  })
  return out.size ? out : null
}
/** The same for many symbols, hourly and from one day up to another. Map symbol -> (Map day -> bars), without the ones Yahoo does not answer about. */
export const hourly = async (symbols, from, to) => {
  const out = new Map(), sec = (d) => Date.parse(d) / 1000
  await pool(symbols, 6, async (s) => { const m = readIntraday(await text(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?period1=${sec(from)}&period2=${sec(to) + 86400}&interval=60m&includePrePost=false`), SECONDS['60m']); if (m) out.set(s, m) })
  return out
}
/** Map symbol -> bars, for the ones Yahoo answers. The ones it did not answer about are added to `lost`. */
export const yahoo = async (symbols, { range = '2y', size = 6, lost = [] } = {}) => {
  const out = new Map()
  await pool([...new Set(symbols)], size, async (s) => {
    if (!out.size && lost.length >= size * 2) return lost.push(s) // nothing at all from Yahoo: stop asking
    const t = await text(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=${range}&interval=1d&events=div%2Csplit`), b = t && readYahoo(t)
    if (b) out.set(s, b); else if (t === null) lost.push(s)
  })
  return out
}

// ---- rates, credit, Fed balance sheet, put/call ------------------------------------------------------------

/** Map id -> [[day, value], ...] */
export const fred = async (ids, from) => {
  const out = new Map()
  await pool(ids, 4, async (id) => {
    const t = await text(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${from}`); if (!t?.startsWith('observation_date')) return
    out.set(id, t.trim().split('\n').slice(1).map((x) => x.trim().split(',')).filter((x) => x[1] && x[1] !== '.').map(([d, v]) => [d, +v]))
  })
  return out
}
/** US Treasury par yields of a year, posted the same evening (FRED is a day later). [{d, '3 Mo': 4.46, ...}] */
export const treasury = async (year, real = false) => {
  const type = real ? 'daily_treasury_real_yield_curve' : 'daily_treasury_yield_curve'
  const t = await text(`https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${year}/all?type=${type}&field_tdr_date_value=${year}&page&_format=csv`)
  if (!t?.startsWith('Date')) return null
  return table(t).map((r) => ({ ...r, d: r.Date.replace(/(\d+)\/(\d+)\/(\d+)/, '$3-$1-$2') })).sort((a, b) => (a.d < b.d ? -1 : 1))
}
/** Cboe's put/call ratios of the given days. [[day, total, equity], ...] */
export const putCall = async (days) => (await pool(days, 5, async (d) => {
  const t = await text(`https://cdn.cboe.com/data/us/options/market_statistics/daily/${d}_daily_options`, { tries: 2 }); if (!t) return null
  try { const v = (n) => +JSON.parse(t).ratios.find((x) => x.name === n).value; return [d, v('TOTAL PUT/CALL RATIO'), v('EQUITY PUT/CALL RATIO')] } catch { return null }
})).filter(Boolean)

// ---- what the sector ETFs hold: State Street's own daily files, one .xlsx each ------------------------------------

/** The named files inside a zip archive, which is what an .xlsx is. */
const unzip = (b, names) => {
  const out = {}; let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--
  if (e < 0) throw new Error('not a zip file')
  for (let i = b.readUInt16LE(e + 10), p = b.readUInt32LE(e + 16); i > 0; i--) {
    const n = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42), name = b.toString('utf8', p + 46, p + 46 + n)
    if (names.includes(name)) { const s = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), raw = b.subarray(s, s + b.readUInt32LE(p + 20)); out[name] = (b.readUInt16LE(p + 10) ? inflateRawSync(raw, { maxOutputLength: 32e6 }) : raw).toString('utf8') }
    p += 46 + n + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32)
  }
  return out
}
const plain = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&')
/** Rows of a workbook's first sheet: [{A: text, B: text, ...}, ...] */
const sheet = (b) => {
  const z = unzip(b, ['xl/worksheets/sheet1.xml', 'xl/sharedStrings.xml']), words = [...(z['xl/sharedStrings.xml'] ?? '').matchAll(/<si>(.*?)<\/si>/gs)].map((m) => plain([...m[1].matchAll(/<t[^>]*>(.*?)<\/t>/gs)].map((t) => t[1]).join('')))
  return [...z['xl/worksheets/sheet1.xml'].matchAll(/<row [^>]*?(?:\/>|>(.*?)<\/row>)/gs)].map((r) => {
    const o = {}
    for (const c of (r[1] ?? '').matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) { const v = /<v>(.*?)<\/v>/s.exec(c[3] ?? '')?.[1], t = /<t[^>]*>(.*?)<\/t>/s.exec(c[3] ?? '')?.[1]; o[c[1]] = /t="s"/.test(c[2]) ? words[+v] ?? '' : plain(v ?? t ?? '') }
    return o
  })
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** One fund's file: {d: day, list: [[symbol, percent], ...]}, stocks only, largest first. Throws when the file is not laid out as expected. */
export const readHoldings = (b) => {
  const rows = sheet(b), h = rows.findIndex((o) => Object.values(o).includes('Ticker') && Object.values(o).includes('Weight')), col = Object.fromEntries(Object.entries(rows[h]).map(([k, v]) => [v, k]))
  const [, dd, mon, yy] = /(\d{1,2})-(\w{3})-(\d{4})/.exec(rows.slice(0, h).flatMap((o) => Object.values(o)).join(' ')), end = rows.findIndex((o, i) => i > h && !o[col.Name])
  const list = rows.slice(h + 1, end < 0 ? undefined : end).filter((o) => /^[A-Z]{1,5}([./-][A-Z])?$/.test(o[col.Ticker]) && +o[col.Weight] > 0).map((o) => [o[col.Ticker].replace(/[./]/g, '-'), Math.round(+o[col.Weight] * 100) / 100]).sort((x, y) => y[1] - x[1])
  if (list.length < 10 || list.reduce((a, x) => a + x[1], 0) < 95) throw new Error('holdings look incomplete')
  return { d: `${yy}-${String(MONTHS.indexOf(mon) + 1).padStart(2, '0')}-${dd.padStart(2, '0')}`, list }
}
/** Weights inside the sector ETFs: {d: day, w: {XLC: [[symbol, percent], ...], ...}}, or null unless every fund answered. */
export const holdings = async (etfs) => {
  const got = await pool(etfs, 4, async (e) => { const b = await bytes(`https://www.ssga.com/us/en/intermediary/library-content/products/fund-data/etfs/us/holdings-daily-us-en-${e.toLowerCase()}.xlsx`, { tries: 2 }); try { return b && readHoldings(b) } catch { return null } })
  return got.every(Boolean) ? { d: got.map((x) => x.d).sort()[0], w: Object.fromEntries(etfs.map((e, i) => [e, got[i].list])) } : null
}
