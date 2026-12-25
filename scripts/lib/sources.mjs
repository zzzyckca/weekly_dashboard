// Where the numbers come from. Every source is free and needs no key.
// Each function returns null (or skips the item) when the source cannot be reached, so one dead site never stops the week.
import { execFile } from 'node:child_process'
import { createGunzip } from 'node:zlib'
import { Readable } from 'node:stream'

const UA = 'Mozilla/5.0'
const MOCK = process.env.WEEKLY_MOCK // tests point every request at a local server
const where = (url) => (MOCK ? `${MOCK}/${url.replace(/^https?:\/\//, '')}` : url)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// Some sites turn away Node's own connection but accept curl, which Windows 10+ and macOS both ship with.
const curl = (url) => new Promise((ok) => execFile('curl', ['-sSL', '--compressed', '-m', '40', '-A', UA, '-w', '\n%{http_code}', url], { maxBuffer: 64e6, windowsHide: true }, (err, out) => {
  if (err || !out) return ok({ status: 0, text: '' })
  const i = out.lastIndexOf('\n'); ok({ status: +out.slice(i + 1), text: out.slice(0, i) })
}))

/** Text of a page, or null. A 404 is an answer, not a failure: no retry. */
export const text = async (url, { tries = 3 } = {}) => {
  const u = where(url)
  for (let i = 0; i < tries; i++) {
    if (i) await wait(700 * 2 ** i)
    try {
      const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: '*/*' }, signal: AbortSignal.timeout(30000) })
      if (r.ok) return await r.text()
      if (r.status === 404) return null
    } catch { /* try the other way */ }
    if (MOCK) continue
    const c = await curl(u)
    if (c.status === 200) return c.text
    if (c.status === 404) return null
  }
  return null
}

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

// ---- US stocks: one 108 MB download from GitHub, read as it streams in, nothing left on disk ------------------

const num = (s) => (s === '' || s === undefined ? NaN : +s)
/** The last `rows` lines of a date,open,high,low,close,adj_close,volume file. */
const parseBars = (buf, rows) => {
  let i = buf.length - 1, k = 0
  if (buf[i] === 10) i--
  for (; i >= 0; i--) if (buf[i] === 10 && ++k === rows) break
  const lines = buf.toString('latin1', i + 1).split('\n'), o = { d: [], o: [], h: [], l: [], c: [], a: [], v: [] }
  for (const ln of lines) {
    const p = ln.split(','); if (p.length < 7 || p[0][0] !== '2') continue
    const c = num(p[4]); if (c !== c) continue
    if (o.d.length && o.d[o.d.length - 1] >= p[0]) { if (o.d[o.d.length - 1] > p[0]) continue; for (const x of Object.values(o)) x.pop() }
    o.d.push(p[0]); o.o.push(num(p[1])); o.h.push(num(p[2])); o.l.push(num(p[3])); o.c.push(c); o.a.push(num(p[5])); o.v.push(num(p[6]))
  }
  return o
}

/** Reads a .tar.gz stream; calls file(name, Buffer) for each regular file that want(name) accepts. */
const untar = async (stream, want, file) => {
  let buf = Buffer.alloc(0), need = null, chunks = [], have = 0
  for await (const part of stream.pipe(createGunzip())) {
    chunks.push(part); have += part.length
    if (have < (need?.end ?? 512)) continue
    buf = Buffer.concat(chunks); let p = 0
    for (;;) {
      if (!need) {
        if (buf.length - p < 512) break
        const h = buf.subarray(p, p + 512); if (!h[0]) { p += 512; continue }
        const s = (a, b) => h.toString('latin1', a, b).replace(/\0.*$/s, ''), size = parseInt(s(124, 136).trim() || '0', 8)
        need = { name: (s(345, 500) ? s(345, 500) + '/' : '') + s(0, 100), size, type: s(156, 157), end: 512 + Math.ceil(size / 512) * 512 }
      }
      if (buf.length - p < need.end) break
      if ((need.type === '0' || need.type === '') && want(need.name)) file(need.name, buf.subarray(p + 512, p + 512 + need.size))
      p += need.end; need = null
    }
    buf = buf.subarray(p); chunks = buf.length ? [buf] : []; have = buf.length
  }
}

/** {bars: Map, files: {universe, constituents, membership, themes, fundamentals}} or null */
export const stockFiles = async ({ repo, branch, rows, say }) => {
  const url = where(`https://codeload.github.com/${repo}/tar.gz/refs/heads/${branch}`)
  for (let i = 0; i < 3; i++) {
    if (i) { say('  下載中斷，重試'); await wait(3000) }
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA } }); if (!r.ok) throw new Error('HTTP ' + r.status)
      const bars = new Map(), files = {}
      await untar(Readable.fromWeb(r.body), (n) => /\/data\/[^/]+\.csv$/.test(n), (n, b) => {
        const k = n.slice(n.lastIndexOf('/') + 1, -4)
        if (k[0] === '_') files[k.slice(1)] = b.toString('utf8')
        else if (!/\.(TW|KS|T)$/.test(k)) { const x = parseBars(b, rows); if (x.d.length) bars.set(k, x) }
      })
      if (bars.size > 500 && files.universe && files.constituents && files.membership) return { bars, files }
      throw new Error('檔案不齊全')
    } catch (e) { if (i === 2) say(`  GitHub 數據取不到：${e.message}`) }
  }
  return null
}

// ---- Yahoo daily bars -------------------------------------------------------------------------------

const zones = new Map()
const localDay = (sec, tz) => { let f = zones.get(tz); if (!f) zones.set(tz, (f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }))); return f.format(sec * 1000) }
export const readYahoo = (t) => {
  let r; try { r = JSON.parse(t).chart.result?.[0] } catch { return null }
  if (!r?.timestamp) return null
  const q = r.indicators.quote[0], adj = r.indicators.adjclose?.[0]?.adjclose ?? q.close, tz = r.meta.exchangeTimezoneName || 'America/New_York', o = { d: [], o: [], h: [], l: [], c: [], a: [], v: [] }
  r.timestamp.forEach((s, i) => {
    const c = q.close[i]; if (c == null) return
    const d = localDay(s, tz); if (o.d.length && o.d[o.d.length - 1] >= d) { if (o.d[o.d.length - 1] > d) return; for (const x of Object.values(o)) x.pop() }
    o.d.push(d); o.o.push(q.open[i] ?? c); o.h.push(q.high[i] ?? c); o.l.push(q.low[i] ?? c); o.c.push(c); o.a.push(adj[i] ?? c); o.v.push(q.volume[i] ?? NaN)
  })
  return o.d.length ? o : null
}
/** Map symbol -> bars, for the ones Yahoo answers. */
export const yahoo = async (symbols, { range = '2y', size = 6 } = {}) => {
  const out = new Map(); let failed = 0
  await pool([...new Set(symbols)], size, async (s) => { if (!out.size && failed >= size * 2) return; const t = await text(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=${range}&interval=1d&events=div%2Csplit`); const b = t && readYahoo(t); if (b) out.set(s, b); else failed++ }) // nothing at all from Yahoo: stop asking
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

/** Nasdaq's industry for each symbol, or null */
export const industries = async () => {
  const t = await text('https://raw.githubusercontent.com/zyhe16/top-us-stock-tickers/main/data/v2/tickers.csv'); if (!t?.startsWith('symbol')) return null
  return new Map(table(t).filter((r) => r.industry).map((r) => [r.symbol.replace(/[/.]/g, '-'), r.industry]))
}
