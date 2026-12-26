// Reads and writes the files under data/. They are JSON with one wrapping call, so the page can load them
// with a plain <script> tag straight from disk, without a server.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import '../../assets/volume.js'
import { addDays } from './calc.mjs'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
export const DATA = process.env.WEEKLY_DATA || path.join(ROOT, 'data')
export const WEEKS = path.join(DATA, 'weeks')
export const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
export const config = (name) => readJson(path.join(ROOT, 'scripts', name))

/** Compact JSON, but one list item per line two levels down, so git shows what changed. */
const lines = (v, depth) => {
  if (!depth || v === null || typeof v !== 'object') return JSON.stringify(v)
  const pack = (x) => (x !== null && typeof x === 'object' ? lines(x, depth - 1) : JSON.stringify(x))
  if (Array.isArray(v)) return v.length && v.some((x) => x !== null && typeof x === 'object') ? `[\n${v.map(pack).join(',\n')}\n]` : JSON.stringify(v)
  const k = Object.entries(v).filter((e) => e[1] !== undefined); return k.length ? `{\n${k.map(([a, b]) => `${JSON.stringify(a)}: ${pack(b)}`).join(',\n')}\n}` : '{}'
}
const write = (p, t) => { fs.mkdirSync(path.dirname(p), { recursive: true }); const tmp = p + '.tmp'; fs.writeFileSync(tmp, t); fs.renameSync(tmp, p) }
const HEAD = /^\s*WEEKLY\.(\w+)\(\s*(?:"([\d-]+)"\s*,|\d+\s*,)?/

/** The JSON inside a data file. Throws with a line number when it does not parse. */
export const load = (p) => {
  const t = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''), m = HEAD.exec(t), name = path.relative(ROOT, p)
  if (!m) throw new Error(`${name}：第一行必須是 WEEKLY.report("2026-12-25", { 這種格式`)
  const end = t.lastIndexOf(')'); if (end < 0) throw new Error(`${name}：結尾缺少 )`)
  const body = t.slice(m[0].length, end)
  try { return { kind: m[1], week: m[2], data: JSON.parse(body) } } catch (e) {
    const at = /position (\d+)/.exec(e.message), line = at ? t.slice(0, m[0].length + +at[1]).split('\n').length : null
    throw new Error(`${name}${line ? ` 第 ${line} 行` : ''}：JSON 格式有錯（${e.message}）`)
  }
}
export const tryLoad = (p) => (fs.existsSync(p) ? load(p).data : null)

export const scanPath = (w) => path.join(WEEKS, `${w}.scan.js`)
export const reportPath = (w) => path.join(WEEKS, `${w}.report.js`)
export const stocksPath = (w) => path.join(WEEKS, `${w}.stocks.js`)
export const chartsPath = (w) => path.join(WEEKS, `${w}.charts.js`)
export const saveCharts = (w, d) => write(chartsPath(w), `WEEKLY.charts("${w}", ${lines(d, 2)});\n`)
export const saveScan = (w, d) => write(scanPath(w), `WEEKLY.scan("${w}", ${lines(d, 2)});\n`)
export const saveEnglish = (w, d) => write(path.join(WEEKS, `${w}.report.en.js`), `WEEKLY.english("${w}", ${JSON.stringify(d, null, 1)});\n`)
export const saveReport = (w, d) => write(reportPath(w), `WEEKLY.report("${w}", ${JSON.stringify(d, null, 1)});\n`)
/** The stocks behind the week's tables. A re-run that has no ETF weights keeps the ones already there. */
export const saveStocks = (w, d) => {
  const old = d.hold ? null : tryLoad(stocksPath(w)); if (old?.hold) { const was = new Map(old.rows.filter((r) => r[12] !== undefined).map((r) => [r[0], r[12]])); d.hold = old.hold; for (const r of d.rows) if (was.has(r[0])) r[12] = was.get(r[0]) }
  write(stocksPath(w), `WEEKLY.stocks("${w}", ${lines(d, 2)});\n`)
}
/** Symbol -> company, for every stock any week lists. Names of stocks that are gone stay, because older weeks still show them. */
export const saveNames = (info) => {
  const p = path.join(DATA, 'names.js'), old = tryLoad(p) ?? {}, all = { ...old }; for (const [k, i] of info) if (i.name) all[k] = i.name
  write(p, `WEEKLY.names(${lines(Object.fromEntries(Object.entries(all).sort((a, b) => (a[0] < b[0] ? -1 : 1))), 1)});\n`)
}
export const saveSeries = (d) => write(path.join(DATA, 'series.js'), `WEEKLY.series(${lines(d, 2)});\n`)
/** What became of the buy points, one row each (see record in build.mjs). */
export const saveRecord = (d) => write(path.join(DATA, 'record.js'), `WEEKLY.record({\n"from": "${d.from}", "back": "${d.back}", "to": "${d.to}",\n"rows": [\n${d.rows.map((r) => JSON.stringify(r)).join(',\n')}\n]});\n`)
export const loadRecord = () => tryLoad(path.join(DATA, 'record.js'))
export const loadSeries = () => tryLoad(path.join(DATA, 'series.js'))
export const loadDays = () => tryLoad(path.join(DATA, 'days.js')) ?? {}
/** The daily charts. Yahoo drops five-minute bars after 60 days, so a stored day keeps its finer volume; and when only two years came in, the older days stay. */
export const saveDays = (now) => {
  const old = loadDays(), RANK = { d: 0, h: 1, f: 2 }, out = { ...old }
  for (const [s, rows] of Object.entries(now)) {
    const was = new Map((old[s] ?? []).map((r) => [r[0], r])), same = (o, r) => Math.abs(o[4] / r[4] - 1) < 0.005 // not after a share split
    const kept = rows.map((r) => { const o = was.get(r[0]); return o && RANK[o[5]] > RANK[r[5]] && same(o, r) ? [...r.slice(0, 5), ...o.slice(5)] : r }), link = rows.length && was.get(rows[0][0])
    out[s] = [...(link && same(link, rows[0]) ? old[s].filter((r) => r[0] < rows[0][0]) : []), ...kept, ...(old[s] ?? []).filter((r) => rows.length && r[0] > rows.at(-1)[0])].slice(-1260)
  }
  write(path.join(DATA, 'days.js'), `WEEKLY.days(${lines(out, 2)});\n`)
}
const PRICES = path.join(DATA, 'prices')
/** data/prices/: the days of every stock and ETF, spread over a fixed number of files. A symbol that is not in the new book any more keeps the days it had, because older weeks still name it. */
export const savePrices = ({ d, s }) => {
  const files = Array.from({ length: Volume.SHELVES }, () => ({}))
  for (let i = 0; i < files.length; i++) { const old = tryLoad(path.join(PRICES, `${Volume.nameOf(i)}.js`)); for (const [k, e] of Object.entries(old?.s ?? {})) { if (s.has(k)) continue; const l = Volume.unpack(e, old.d).filter((r) => r[0] >= d[0]); if (l.length >= 5) files[i][k] = Volume.pack(l, d, { candles: e.b.length / 4, volume: true }) } }
  for (const [k, e] of s) files[Volume.shelf(k)][k] = e
  files.forEach((f, i) => write(path.join(PRICES, `${Volume.nameOf(i)}.js`), `WEEKLY.prices(${i}, ${lines({ d, s: Object.fromEntries(Object.entries(f).sort((a, b) => (a[0] < b[0] ? -1 : 1))) }, 2)});\n`))
}
export const loadIndex = () => tryLoad(path.join(DATA, 'index.js'))
export const loadWatch = () => readJson(path.join(DATA, 'watchlist.json'))
/** The stock list of the last run and the index members over time: {stocks: [{s, name, sector, industry, cap, stock}], members: [[symbol, index, from, to, sector]]} */
export const loadLists = () => ({ stocks: readJson(path.join(DATA, 'universe.json')).rows.map(([s, name, sector, industry, m]) => ({ s, name, sector, industry, cap: m * 1e6, stock: true })), members: readJson(path.join(DATA, 'members.json')).rows })
/** The two lists keep these five columns: another program of the owner reads them from GitHub. Revenue growth has a file of its own, for the weekday runs, which do not ask the SEC. */
export const saveLists = ({ stocks, members, revenue }) => {
  const by = (a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1), file = (name, rows) => write(path.join(DATA, name), `{"rows":[\n${rows.sort(by).map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`)
  file('universe.json', stocks.map((r) => [r.s, r.name, r.sector, r.industry, Math.round(r.cap / 1e6)])); file('members.json', members); if (revenue) file('revenue.json', revenue)
}
/** Symbol -> {yoy, q} for every company the SEC had on the last full run, or null. */
export const loadRevenue = () => { const p = path.join(DATA, 'revenue.json'); return fs.existsSync(p) ? new Map(readJson(p).rows.map(([s, yoy, q]) => [s, { yoy, q }])) : null }
/** Revenue growth as an earlier scan had it (this week's own if there is one), symbol -> {yoy, q}, for when the SEC cannot be asked. */
export const revenueBefore = (week) => { const w = weekList().filter((x) => x <= week && fs.existsSync(scanPath(x))).at(-1), out = new Map(); for (const r of (w && tryLoad(scanPath(w))?.stocks) || []) if (r.rev !== null) out.set(r.s, { yoy: r.rev, q: r.q }); return out }
/** The last reporting dates that were saved, when Nasdaq's calendar cannot be reached; null when they are over a month old. */
export const earnBefore = (week) => { for (const w of weekList().filter((x) => x <= week && x > addDays(week, -35)).reverse()) { const e = tryLoad(scanPath(w))?.earn; if (e) return e } return null }
/** What the sector ETFs held when that was last saved, {d: the day, w: {XLC: [[symbol, percent], ...]}}, for a day when State Street cannot be reached; null when that is over ten days ago. */
export const holdBefore = (week, day) => {
  for (const w of weekList().filter((x) => x <= week).slice(-3).reverse()) { const t = tryLoad(stocksPath(w)); if (t?.hold) return (Date.parse(day) - Date.parse(t.hold)) / 864e5 > 10 ? null : { d: t.hold, w: Object.fromEntries(t.sec.map((etf, i) => [etf, t.rows.filter((r) => r[2] === i && Number.isFinite(r[12])).map((r) => [r[0], r[12]])])) } }
  return null
}
export const weekList = () => (fs.existsSync(WEEKS) ? [...new Set(fs.readdirSync(WEEKS).map((f) => /^(\d{4}-\d\d-\d\d)\.(scan|report)\.js$/.exec(f)?.[1]).filter(Boolean))].sort() : [])

/** Chinese industry and theme names -> English, for the page to show side by side. Nasdaq's own wording, minus prefixes and asides. */
const english = () => Object.fromEntries([...Object.entries(config('industry-names.json')).map(([en, zh]) => [zh, en.replace(/^(Biotechnology|Computer Software): ?|^Services-/, '').replace(/ ?\([^)]*\)/g, '').replace(/:(?=\S)/, ': ').replace('oil Co', 'Oil Co').replace('Resarch', 'Research').replace('RETAIL', 'Retail').replace('peripheral equipment', 'Peripheral Equipment')]), ...Object.entries(config('config.json').themeEnglish ?? {})])
/** Puts a fingerprint of all code and data behind the addresses in index.html. A browser may hold on to a file for ten minutes after a push; at a new address it fetches the new one at once. */
const stamp = () => {
  if (DATA !== path.join(ROOT, 'data')) return // a scratch copy of the data
  const h = crypto.createHash('sha256'); for (const dir of [path.join(ROOT, 'assets'), DATA, WEEKS, PRICES].filter((x) => fs.existsSync(x))) for (const f of fs.readdirSync(dir).filter((x) => /\.(js|css)$/.test(x)).sort()) h.update(f).update(fs.readFileSync(path.join(dir, f)))
  const p = path.join(ROOT, 'index.html'), v = h.digest('hex').slice(0, 8), t = fs.readFileSync(p, 'utf8'), n = t.replace(/((?:src|href)="(?:assets|data)\/[\w.-]+\.(?:js|css))(?:\?v=\w+)?"/g, `$1?v=${v}"`); if (n !== t) write(p, n)
}

const PHASE = { success: 0, warning: 1, danger: 2 }
/** data/index.js: the list of weeks, each with the few numbers that the front page, the bubble page and the history page compare across weeks. */
export const buildIndex = () => {
  const old = loadIndex() ?? {}, names = old.bubbleItems ?? [], weeks = []
  for (const w of weekList()) {
    const got = tryLoad(reportPath(w)), r = got && (got.changeNote || got.metrics?.indices) ? got : null, s = tryLoad(scanPath(w)), o = { w, report: r ? 1 : 0, scan: s ? 1 : 0, ...(fs.existsSync(stocksPath(w)) ? { stocks: 1 } : {}), ...(fs.existsSync(chartsPath(w)) ? { charts: 1 } : {}) } // a blank draft does not count
    if (r) {
      const items = r.bubble?.items ?? []; for (const x of items) { const k = x.metric.replace(/\s/g, ''); if (!names.some((n) => n.replace(/\s/g, '') === k)) names.push(x.metric) }
      const ph = [null, null, null]; for (const p of r.macro?.phases ?? []) { const k = Object.keys(PHASE).find((q) => p.color?.includes(q)); if (k) ph[PHASE[k]] = p.pct }
      const act = r.tradingPlan?.scenarios?.find((x) => x.active)
      Object.assign(o, { label: r.label ?? r.date, note: r.changeNote ?? '', head: r.verdict?.headline ?? '', expo: r.verdict?.exposure ?? '', phases: ph.includes(null) ? null : ph, bubble: items.length ? items.reduce((a, x) => a + x.score, 0) : null, items: names.map((n) => items.find((x) => x.metric.replace(/\s/g, '') === n.replace(/\s/g, ''))?.score ?? null), active: act ? { t: act.title, p: act.prob, tone: act.tone } : null, out: r.tradingPlan?.lastWeekOutcome ? { t: r.tradingPlan.lastWeekOutcome.scenarioTitle, hit: r.tradingPlan.lastWeekOutcome.hit ? 1 : 0, note: r.tradingPlan.lastWeekOutcome.note } : null, flag: r.dataNote ? 1 : 0 })
    }
    // the same lines in English, for the week's own page, the ribbon and the history
    const t = r && tryLoad(path.join(WEEKS, `${w}.report.en.js`)); if (t) o.en = { note: t.changeNote ?? '', head: t['verdict.headline'] ?? '', ...(t['tradingPlan.lastWeekOutcome.note'] ? { out: t['tradingPlan.lastWeekOutcome.note'] } : {}) }
    if (s) Object.assign(o, { asof: s.asof, ...(s.part ? { part: 1 } : {}), state: s.state, spy: s.tick?.SPY?.w ?? null, c: s.tick?.SPY?.c ?? null, ok: s.checks?.filter((x) => x.ok).length ?? null, of: s.checks?.filter((x) => x.ok !== null).length ?? null, chk: s.checks?.map((x) => x.ok ?? '-').join('') ?? '' })
    weeks.push(o)
  }
  for (const o of weeks) if (o.items) while (o.items.length < names.length) o.items.push(null)
  const d = { bubbleItems: names, bubbleTrend: old.bubbleTrend ?? [], watch: loadWatch().tickers, days: Object.keys(loadDays()), ...(fs.existsSync(path.join(DATA, 'record.js')) ? { record: 1 } : {}), en: english(), weeks }
  write(path.join(DATA, 'index.js'), `WEEKLY.index(${lines(d, 2)});\n`); stamp()
  return d
}

/** New weekly values over the stored ones; a null never replaces a number. */
export const mergeWeekly = (old, fridays, v) => {
  const all = [...new Set([...(old?.w ?? []), ...fridays])].sort(), out = {}, at = new Map(fridays.map((d, i) => [d, i])), was = new Map((old?.w ?? []).map((d, i) => [d, i]))
  for (const k of new Set([...Object.keys(old?.v ?? {}), ...Object.keys(v)])) out[k] = all.map((d) => { const a = at.has(d) ? v[k]?.[at.get(d)] ?? null : null; return a ?? (was.has(d) ? old.v[k]?.[was.get(d)] ?? null : null) })
  return { w: all, v: out }
}
/** The last days over the stored daily values, three years in all. A value that was not kept before is null until then. */
export const mergeDaily = (old, v) => {
  const n = old ? old.d.filter((d) => d < v.d[0]).length : 0, out = {}; for (const k of Object.keys(v)) out[k] = [...(old?.[k] ?? Array(n).fill(null)).slice(0, n), ...v[k]].slice(-756); return out
}
