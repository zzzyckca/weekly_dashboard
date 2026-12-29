// Turns downloaded bars into one week's scan and the long-run series.
import * as C from './calc.mjs'

const { r1, r2, pct } = C
export const INDEX = ['SPY', 'QQQ', 'DIA', 'IWM', 'RSP', 'SOXX']
/** The daily charts on the overview. Their days are in data/days.js, five years of them. */
export const CHARTS = ['SPY', 'QQQ']
/** Symbols fetched with ten years of history, for the ratio charts. */
export const LONG = ['^GSPC', '^IXIC', 'RSP', 'SPHB', 'SPLV', 'TLT', 'DBC', 'RINF', 'ARKK', 'IPO', 'QUAL', 'VYM']
export const EXTRA = ['^VIX', '^VIX3M', 'DX-Y.NYB', 'BTC-USD', 'BZ=F', 'CL=F']
export const FRED = { hy: 'BAMLH0A0HYM2', ig: 'BAMLC0A0CM', em: 'BAMLEM4BRRBLCRPIOAS', walcl: 'WALCL', curve: 'T10Y2Y', be10: 'T10YIE', be5: 'T5YIE', real10: 'DFII10', y3m: 'DGS3MO', y2: 'DGS2', y5: 'DGS5', y7: 'DGS7', y10: 'DGS10', y20: 'DGS20', y30: 'DGS30', effr: 'DFF', lo: 'DFEDTARL', cp: 'CPFFM' }
const TSY = { y3m: '3 Mo', y2: '2 Yr', y5: '5 Yr', y7: '7 Yr', y10: '10 Yr', y20: '20 Yr', y30: '30 Yr' }
const MONTH = 'FGHJKMNQUVXZ'
export const zq = (k) => `ZQ${MONTH[+k.slice(5) - 1]}${k.slice(2, 4)}.CBT` // '2027-01' -> ZQF27.CBT

const shortName = (n, w = 34) => {
  const s = String(n).split(/ (?:Common|Class [A-C]|Ordinary|American Depositary|Depositary|Capital Stock|Subordinate|ADS|ADR)\b/)[0].replace(/^[ ,.-]+|[ ,.-]+$/g, '')
  return s.length <= w ? s : s.slice(0, w).replace(/ \S*$/, '').replace(/[ ,&-]+$/, '')
}

/** [[Friday, index of the week's last session], ...] for a list of days */
const weekEnds = (ix) => { const ends = []; ix.forEach((d, i) => { const f = C.fridayOf(d); if (ends.length && ends[ends.length - 1][0] === f) ends[ends.length - 1][1] = i; else ends.push([f, i]) }); return ends }
/**
 * One place for everything that was downloaded, on SPY's calendar.
 * list: [{s, name, sector, industry, cap, liquid}]. members: [[symbol, index, from, to, GICS sector]]. revenue: Map symbol -> {yoy, q}
 */
export const prepare = ({ bars, list, members, revenue, etf, long, config, names, etfList, watch }) => {
  const ix = bars.get('SPY').d, info = new Map(), zh = (e) => names[e] ?? e
  for (const r of list) info.set(r.s, { name: shortName(r.name), sector: r.sector, cap: r.cap, liquid: r.liquid, industry: zh(r.industry || 'Uncategorized') })
  for (const [k, , , , sector] of members) if (sector) info.set(k, { name: k, cap: 0, liquid: false, ...info.get(k), sector })
  const themes = [...Object.entries(config.themes), ['半導體（全部）', [...info].filter(([, i]) => i.industry === zh('Semiconductors')).map(([k]) => k)]]
  const mk = C.buildMarket({ bars, ix, members: members.map(([symbol, index, from, to]) => ({ symbol, index, from, to })), info, themes, revenue: (k) => revenue.get(k) })
  const all = new Map([...etf, ...long, ...bars]); for (const e of etfList) if (e.y && all.has(e.y)) all.set(e.s, all.get(e.y))
  return { ix, ends: weekEnds(ix), decade: weekEnds(long.get('^GSPC')?.d ?? ix).map((e) => e[0]), mk, all, etfList, watch, info, cache: new Map() }
}
/** Payouts that Yahoo has not recorded yet, from scripts/payouts.json, taken off the adjusted closes before them. One that Yahoo knows by now is left alone. */
export const addPayouts = (bars, list) => {
  for (const [s, days] of Object.entries(list)) for (const [d, sum] of Object.entries(days)) {
    const b = bars.get(s), i = b ? b.d.indexOf(d) : -1; if (i < 1) continue
    const cut = sum / b.c[i - 1]; if (paid(b, i) < cut / 2) for (let k = 0; k < i; k++) b.a[k] *= 1 - cut
  }
}
/** What a fund paid out on day i of its bars, as a share of its price. */
const paid = (b, i) => 1 - (b.a[i - 1] * b.c[i]) / (b.c[i - 1] * b.a[i])
/** Whether a fund paid out around this time last year and has not yet this year, as far as is known. Yahoo is often late with the payouts of December, and until then the fund's scores are too low. */
export const unpaid = (b, day) => {
  const shift = (d, n) => C.addDays(d, n), had = []; for (let i = 1; i < b.d.length && b.d[i] <= day; i++) if (paid(b, i) > 0.004) had.push(b.d[i])
  return had.some((d) => { const due = shift(d, 365); return shift(due, 5) < day && shift(due, 40) > day && !had.some((q) => q > shift(due, -25)) })
}
const aligned = (ctx, s) => { if (!ctx.cache.has(s)) ctx.cache.set(s, ctx.all.has(s) ? C.align(ctx.all.get(s), ctx.ix) : null); return ctx.cache.get(s) }
/** Last value on or before a day in [[day, value], ...] (sorted). */
export const asOf = (list, day) => { let a = 0, b = (list?.length ?? 0) - 1, k = -1; while (a <= b) { const m = (a + b) >> 1; if (list[m][0] <= day) { k = m; a = m + 1 } else b = m - 1 } return k < 0 ? null : list[k] }
const closeAt = (ctx, s, day, key = 'c', stale = 6) => { const b = ctx.all.get(s); if (!b) return null; let a = 0, z = b.d.length - 1, k = -1; while (a <= z) { const m = (a + z) >> 1; if (b.d[m] <= day) { k = m; a = m + 1 } else z = m - 1 } return k < 0 || (Date.parse(day) - Date.parse(b.d[k])) / 864e5 > stale ? null : b[key][k] }

// ---- the ten checks -------------------------------------------------------------------------------------

const avg = (x) => { const v = x.filter((n) => n !== null && Number.isFinite(n)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN }
/** Each check is a plain comparison; `ok` is null when a number is missing. */
export const checks = (ctx, i, hy) => {
  const { ix, ends, mk } = ctx, t = ends[i][1], w = (k) => ends[i - k][1], D = mk.D, day = ix[t], out = []
  const add = (id, ok, x, y) => out.push({ id, ok: !Number.isFinite(x) || !Number.isFinite(y) ? null : ok ? 1 : 0, x: r2(x), y: r2(y) })
  const ma = (s, n) => { const c = aligned(ctx, s)?.c; if (!c || t < n - 1) return NaN; let q = 0; for (let k = t - n + 1; k <= t; k++) q += c[k]; return q / n }, px = (s) => aligned(ctx, s)?.c[t] ?? NaN
  const m50 = ma('SPY', 50), m200 = ma('SPY', 200)
  out.push({ id: 'trend', ok: px('SPY') > m50 && m50 > m200 ? 1 : 0, x: r2(px('SPY')), y: r2(m50), z: r2(m200) })
  const four = ['SPY', 'QQQ', 'IWM', 'RSP'], over = four.filter((s) => px(s) > ma(s, 50)); out.push({ id: 'indices', ok: over.length >= 3 ? 1 : 0, x: over.length, y: 4, who: four.filter((s) => !over.includes(s)) })
  add('breadth', D.p50[t] >= 50, D.p50[t], 50)
  add('breadthUp', D.p50[t] > D.p50[w(4)], D.p50[t], D.p50[w(4)])
  let h = 0, l = 0; for (let d = w(1) + 1; d <= t; d++) { h += D.nh[d]; l += D.nl[d] } const days = t - w(1); add('highs', h > l, h / days, l / days)
  add('leaders', D.lead[t] > D.lead[w(4)], D.lead[t], D.lead[w(4)])
  const f = mk.follow(w(2), w(1), t); out.push({ id: 'follow', ok: f.n < 10 ? null : f.med > 0 ? 1 : 0, x: f.med, y: 0, n: f.n, up: f.up })
  const ratio = (d) => { const a = closeAt(ctx, 'SPHB', d, 'a'), b = closeAt(ctx, 'SPLV', d, 'a'); return a && b ? a / b : null }, now = ratio(day), ten = Array.from({ length: 10 }, (_, k) => ratio(ix[w(k)])); add('risk', now > avg(ten), now, ten.includes(null) ? null : avg(ten))
  const a = asOf(hy, day), b = asOf(hy, ix[w(4)]); add('credit', a && b && a[1] < b[1], a?.[1] ?? null, b?.[1] ?? null)
  const v = closeAt(ctx, '^VIX', day), v3 = closeAt(ctx, '^VIX3M', day); add('vix', v < 20 && v < v3, v, v3)
  return out
}

// ---- the daily charts ------------------------------------------------------------------------------------------------

/** One symbol's days up to `last`, as data/days.js keeps them (the layout is in assets/volume.js). px: daily bars; hours, fives: Map day -> [[high, low, volume], ...] or null. */
export const dayRows = (px, { hours, fives } = {}, last) => {
  // Yahoo sometimes has only a part of a day, and now and then a price that was never traded, outside the day's own range
  const whole = (i, set) => { const l = set?.get(px.d[i]); if (!l || l.reduce((s, b) => s + b[2], 0) < 0.4 * px.v[i]) return null; const q = l.map(([h, lo, v]) => [Math.min(h, px.h[i]), Math.max(lo, px.l[i]), v]).filter(([h, lo]) => h >= lo); return q.length ? q : null }
  return px.d.map((d, i) => { const f = whole(i, fives), h = f ? null : whole(i, hours); return [d, r2(px.o[i]), r2(px.h[i]), r2(px.l[i]), r2(px.c[i]), ...(f ? ['f', ...C.dayVolume(f)] : h ? ['h', ...C.dayVolume(h)] : ['d', Math.round((px.v[i] || 0) / 1e4)])] }).filter((r) => r[0] <= last)
}

/** The stocks whose charts a week's page shows: its leaders and the watchlist. Name on the page -> name at Yahoo. */
export const charted = (ctx, scan) => new Map([...ctx.watch.filter((x) => scan.tick[x.t]).map((x) => [x.t, x.y ?? x.t]), ...scan.stocks.map((r) => [r.s, r.s])])
/**
 * Their charts, for data/weeks/*.charts.js: {d: sessions, s: {name: {c, b, no, p}}}; c, b and no are the days (Volume.pack), p is the volume profile of the candles (stockProfile).
 * hours: Map name at Yahoo -> its hourly bars. rows: SPY and QQQ as data/days.js has them, so that both pages show the same.
 */
export const chartWeek = (ctx, friday, scan, hours, rows) => {
  const { ix, ends } = ctx, t = ends.find((e) => e[0] === friday)[1], from = Math.max(0, t + 1 - Volume.CANDLES - Volume.BEFORE), d = ix.slice(from, t + 1), s = {}
  for (const [k, y] of charted(ctx, scan)) {
    const own = rows[k]?.filter((r) => r[0] >= d[0] && r[0] <= ix[t]); if (own?.length === d.length) { const l = own.slice(-Volume.CANDLES), p = Volume.at(l, Volume.stepFor(l.length)), top = Math.max(...p.v); s[k] = { ...Volume.pack(own, d), p: [Math.round(p.lo / p.step), p.step, ...Volume.area(p.v), ...p.v.map((x) => Math.round((99 * x) / top))] }; continue }
    const x = aligned(ctx, y); if (!x) continue; const l = []; for (let i = from; i <= t; i++) if (x.c[i] === x.c[i]) l.push([ix[i], r2(x.o[i]), r2(x.h[i]), r2(x.l[i]), r2(x.c[i]), x.h[i], x.l[i], x.v[i]])
    if (l.length < 5) continue; const p = C.stockProfile(l.slice(-Volume.CANDLES).map((r) => [r[0], r[5], r[6], r[7]]), hours.get(y)); s[k] = { ...Volume.pack(l, d), ...(p ? { p } : {}) }
  }
  return { d, s }
}

/** Two years of daily prices of the given symbols, for data/prices/ (see Volume.pack): {d: sessions, s: Map symbol -> days in short}. */
export const priceBook = (ctx, t, symbols) => {
  const from = Math.max(0, t + 1 - Volume.KEEP), d = ctx.ix.slice(from, t + 1), s = new Map()
  for (const k of symbols) { const x = aligned(ctx, ctx.watch.find((w) => w.t === k)?.y ?? k), l = []; if (!x) continue; for (let i = from; i <= t; i++) if (x.c[i] === x.c[i]) l.push([ctx.ix[i], x.o[i], x.h[i], x.l[i], x.c[i], x.v[i] || 0]); if (l.length >= 5) s.set(k, Volume.pack(l, d, { candles: Volume.KEEP, volume: true })) }
  return { d, s }
}

// ---- one week ------------------------------------------------------------------------------------------------

export const scanWeek = (ctx, friday, { hy, ig, yields, late = [] } = {}) => {
  const { ix, ends, mk, all, etfList, watch } = ctx, i = ends.findIndex((e) => e[0] === friday); if (i < 45) throw new Error(`數據裡沒有 ${friday} 這一週，或往前不足一年`)
  const t = ends[i][1], w1 = ends[i - 1][1], we = ends.slice(Math.max(0, i - 120), i + 1).map((e) => e[1]), M = mk.at(t, we), etfs = C.scanEtfs({ list: etfList, bars: all, ix, t, weekEnds: we })
  const days = ix.slice(w1 + 1, t + 1), tick = {}
  for (const s of [...new Set([...INDEX, ...C.SECTORS.map((x) => x[2]), ...watch.map((x) => x.t)])]) {
    const y = watch.find((x) => x.t === s)?.y, x = aligned(ctx, y ?? s); if (!x) continue
    const k = C.ticker(x, ix, t, we); if (!k) continue
    const p = (() => { let q = w1; while (q > 0 && !(x.c[q] === x.c[q])) q--; return ix[q] })(); if (p !== ix[w1]) k.from = p // no price on last week's final day
    const st = (legs) => r1(C.strength(x.a, t, legs)); k.a = st(C.LEGS.a); k.b = st(C.LEGS.b); tick[s] = k
  }
  const spy = aligned(ctx, 'SPY')
  let vol = 0, base = 0; for (let d = w1 + 1; d <= t; d++) vol += spy.v[d]; for (let d = w1 - 49; d <= w1; d++) base += spy.v[d]
  const line = (s) => days.map((d) => r2(closeAt(ctx, s, d, 'c', 0) ?? NaN)), list = (q) => days.map((d) => { const x = asOf(q, d); return x && x[0] === d ? x[1] : null })
  // [this week, last week, four weeks ago, day of the latest value]
  const wks = [t, w1, ends[i - 4][1]].map((q) => ix[q]), px = (s) => [...wks.map((d) => r2(closeAt(ctx, s, d) ?? NaN)), ix[t]], obs = (q) => { const x = wks.map((d) => asOf(q, d)); return x[0] ? [...x.map((e) => e?.[1] ?? null), x[0][0]] : null }
  const own = (k) => [M.now[k], M.w1[k], M.w4[k], ix[t]], read = { VIX: px('^VIX'), VIX3M: px('^VIX3M'), DXY: px('DX-Y.NYB'), BTC: px('BTC-USD').map((x) => (typeof x === 'number' ? Math.round(x) : x)), BRENT: px('BZ=F'), WTI: px('CL=F'), HY: obs(hy), IG: obs(ig), '2Y': obs(yields?.y2), '10Y': obs(yields?.y10), '30Y': obs(yields?.y30), REAL10: obs(yields?.real10), P20: own('p20'), P50: own('p50'), P200: own('p200'), LEAD: own('lead'), SCORE: own('score') }
  for (const k of Object.keys(read)) if (!read[k] || read[k][0] === null || Number.isNaN(read[k][0])) delete read[k]
  return {
    asof: ix[t], days, prev: ix[w1], ...M, late: [...new Set([...late, ...etfs.late])], unpaid: etfList.filter((e) => all.has(e.y ?? e.s) && unpaid(all.get(e.y ?? e.s), ix[t])).map((e) => e.s),
    checks: checks(ctx, i, hy), etfs: etfs.rows, rrg: { d: we.slice(-8).map((q) => ix[q]), s: etfs.rrg }, rrgd: { d: ix.slice(t - 9, t + 1), s: etfs.rrgd }, tick,
    vol: r2(vol / days.length / (base / 50)), read, wk: { vix: line('^VIX'), y10: list(yields?.y10), y2: list(yields?.y2), hy: list(hy) },
  }
}

/** The stocks behind a finished scan's tables. hold: State Street's own weights, {d, w: {XLC: [[symbol, percent], ...]}}, or null. */
export const stockWeek = (ctx, friday, scan, hold) => {
  const { ends, mk, ix } = ctx, i = ends.findIndex((e) => e[0] === friday), we = ends.slice(Math.max(0, i - 120), i + 1).map((e) => e[1]), d = mk.detail(ends[i][1], we, scan), by = new Map(d.rows.map((r) => [r[0], r]))
  if (hold) for (const [etf, list] of Object.entries(hold.w)) for (const [k, w] of list) {
    const n = d.sec.indexOf(etf), r = by.get(k) ?? (d.rows.push([k, -1, n, null, null, null, null, null, null, 0, null, null]), d.rows.at(-1)) // held, but without a price of its own here
    r[2] = n; r[12] = w
  }
  return { asof: ix[ends[i][1]], hold: hold?.d ?? null, ...d }
}

/** The reporting dates of the stocks a page can show, out of the whole calendar (see earnings in sources.mjs). */
export const reports = (earn, symbols) => {
  if (!earn) return null; const own = new Set(symbols), d = {}; for (const [day, l] of Object.entries(earn.d)) { const q = l.split(' ').filter((s) => own.has(s.replace(/[<>]$/, ''))); if (q.length) d[day] = q.join(' ') }
  return { to: earn.to, d }
}

/**
 * What became of every buy point of the leaders (Plan.turn), for data/record.js: {from, back: up to this day it was worked out afterwards, to, rows: [[day, symbol, whether the averages were close together, entry, stop, the day it was sold for good or '', targets reached, result in multiples of the risk], ...]}.
 * Bought at that day's close and held by the page's own rules (Plan.follow); one in a stock that is still held from an earlier one does not count. old: the record so far. Rows that are done stay as they were written; the ones still held are worked out again, and so are the buy points of the last day in it, whose high and low were not final that evening.
 */
export const record = (ctx, old, t) => {
  const { ix, mk } = ctx, memo = new Map(), day = ix[t], redo = old?.to < day ? old.to : day, rows = (old?.rows ?? []).filter((r) => r[0] < redo && r[0] >= C.addDays(day, -730)).map((r) => [...r])
  const barsOf = (k) => { if (!memo.has(k)) { const s = mk.S.get(k), l = [], at = new Map(); for (let d = 0; s && d <= t; d++) if (s.c[d] === s.c[d]) { at.set(ix[d], l.length); l.push([ix[d], r2(s.o[d]), r2(s.h[d]), r2(s.l[d]), r2(s.c[d])]) } memo.set(k, { l, at }) } return memo.get(k) }
  const row = (k, tight, l, i) => { const f = Plan.follow(l, i); return [l[i][0], k, tight, f.px, f.sl, f.out === null ? '' : l[f.out][0], f.k, r2(f.r)] }
  rows.forEach((r, n) => { if (r[5]) return; const { l, at } = barsOf(r[1]), i = at.get(r[0]); if (i !== undefined) rows[n] = row(r[1], r[2], l, i); else if (C.addDays(r[0], 40) < day) r[5] = day }) // a stock without prices any more is closed at its last result
  const until = new Map(); for (const r of rows) until.set(r[1], r[5] || '9')
  for (let d = Math.max(51, old ? ix.findIndex((q) => q >= redo) : 0); d <= t; d++) for (const k of [...mk.leaders(d)].sort()) {
    if ((until.get(k) ?? '') >= ix[d]) continue
    const { l, at } = barsOf(k), i = at.get(ix[d]), e = i >= 51 && Plan.turn(l.slice(i - 50, i + 1)); if (!e) continue
    const r = row(k, +(e.was === 'tight'), l, i); rows.push(r); until.set(k, r[5] || '9')
  }
  rows.sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1)); return { from: rows[0]?.[0] ?? day, back: old?.back ?? day, to: day, rows }
}

// ---- long-run series ---------------------------------------------------------------------------------------------

/** Weekly values for the given Fridays. src: {fred: Map, yields: {y10: [[d, v]]...}}. inner: the Fridays to work the market's own numbers out for; the others keep what is stored. */
export const weeklySeries = (ctx, fridays, src, inner) => {
  const { ix, ends, mk } = ctx, at = new Map(ends.map((e) => [e[0], e[1]])), v = {}
  const own = (f) => (d, t) => (t === undefined || !inner.has(d) ? null : f(d, t)), put = (k, f) => { v[k] = fridays.map((d) => { const x = f(d, at.get(d)); return x === null || x === undefined || !Number.isFinite(x) ? null : x }) }
  for (const k of ['p20', 'p50', 'p200', 'lead', 'nh', 'nl']) put(k, own((d, t) => r1(mk.D[k][t])))
  put('score', own((d, t) => Math.round(mk.D.score[t])))
  const c = (s, k = 'c') => (d, t) => closeAt(ctx, s, t === undefined ? d : ix[t], k), div = (a, b) => (d, t) => { const x = a(d, t), y = b(d, t); return x && y ? Math.round((x / y) * 1e4) / 1e4 : null }, r0 = (x) => Math.round(x) || null
  for (const [k, s, f, q] of [['spy', 'SPY', r2], ['spx', '^GSPC', r2], ['comp', '^IXIC', r2], ['vix', '^VIX', r2], ['vix3m', '^VIX3M', r2], ['dxy', 'DX-Y.NYB', r2], ['btc', 'BTC-USD', r0], ['brent', 'BZ=F', r2], ['rinf', 'RINF', r2, 'a']]) put(k, (d, t) => f(c(s, q)(d, t)))
  put('beta', div(c('SPHB', 'a'), c('SPLV', 'a'))); put('bondcom', div(c('TLT', 'a'), c('DBC', 'a'))); put('conc', div(c('^GSPC'), c('RSP', 'a')))
  // young growth stories (ARKK, IPO) against companies that already earn it (QUAL, VYM)
  const g2 = (x, y) => (d, t) => { const p = c(x, 'a')(d, t), q = c(y, 'a')(d, t); return p && q ? Math.sqrt(p * q) : null }; put('story', div(g2('ARKK', 'IPO'), g2('QUAL', 'VYM')))
  for (const k of Object.keys(FRED)) { if (k === 'cp' || k === 'effr' || k === 'lo') continue; const q = src.yields?.[k] ?? src.fred.get(FRED[k]); if (q) put(k, (d) => { const x = asOf(q, d); return x && (Date.parse(d) - Date.parse(x[0])) / 864e5 < 12 ? (k === 'walcl' ? Math.round(x[1] / 1000) : x[1]) : null }) }
  put('ok', own((d) => { const i = ends.findIndex((e) => e[0] === d); if (i < 45) return null; const q = checks(ctx, i, src.fred.get(FRED.hy)); return q.some((x) => x.ok === null) ? null : q.filter((x) => x.ok).length }))
  return v
}

/** Daily market internals from day index a to b; and by sector, under the name of its ETF, the share of its members above their 20-day average. */
export const dailySeries = (ctx, a, b) => {
  const { ix, mk } = ctx, w = mk.wideDaily(a, b), cut = (x) => Array.from(x.slice(a, b + 1), r1), spx = mk.D.count.slice(a, b + 1)
  return { d: ix.slice(a, b + 1), spy: Array.from(aligned(ctx, 'SPY').c.slice(a, b + 1), r2), p20: cut(mk.D.p20), p50: cut(mk.D.p50), p200: cut(mk.D.p200), net: Array.from(spx, (n, i) => Math.round(((mk.D.nh[a + i] - mk.D.nl[a + i]) / 100) * n)), wide: w.nh.map((x, i) => x - w.nl[i]), n: w.n, ...Object.fromEntries(C.SECTORS.map(([, , etf], j) => [etf, Array.from(mk.sec20[j].slice(a, b + 1), (x) => (Number.isFinite(x) ? Math.round(x) : null))])) }
}

/** Treasury's own table for this year on top of FRED's history. */
export const mergeYields = (fredMap, nominal, real) => {
  const out = {}, over = (k, col, rows) => { const base = (fredMap.get(FRED[k]) ?? []).slice(), m = new Map(base); for (const r of rows ?? []) if (r[col] !== '' && r[col] !== undefined && Number.isFinite(+r[col])) m.set(r.d, +r[col]); out[k] = [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1)) }
  for (const [k, col] of Object.entries(TSY)) over(k, col, nominal)
  over('real10', '10 YR', real)
  return out
}

/** Meeting odds for the week ending on a Friday, or null when futures prices are missing. */
export const fedOdds = (ctx, friday, day, meetings, src) => {
  const price = {}, m0 = day.slice(0, 7); for (let k = 0; k < 14; k++) { const m = C.addMonths(m0, k), p = closeAt(ctx, zq(m), day, 'c', 8); if (p) price[m] = p }
  const lo = asOf(src.fred.get(FRED.lo), day), effr = asOf(src.fred.get(FRED.effr), day); if (!lo || Object.keys(price).length < 3) return null
  const odds = C.meetingOdds({ price, meetings, day, lo: Math.round(lo[1] * 100), effr: effr?.[1] }); return odds.length ? { w: friday, d: day, lo: Math.round(lo[1] * 100), m: odds } : null
}
