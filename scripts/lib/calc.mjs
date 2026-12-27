// The math. No network, no files: bars in, plain objects out.
// Definitions match the daily scanner (market_scanner.py), sampled at each week's last session.

import '../../assets/volume.js'
import '../../assets/plan.js'

export const SECTORS = [
  // GICS name, short code, SPDR ETF, Chinese name
  ['Information Technology', 'it', 'XLK', '科技'],
  ['Communication Services', 'com', 'XLC', '通訊'],
  ['Consumer Discretionary', 'cd', 'XLY', '可選消費'],
  ['Consumer Staples', 'cs', 'XLP', '必需消費'],
  ['Financials', 'fin', 'XLF', '金融'],
  ['Industrials', 'ind', 'XLI', '工業'],
  ['Health Care', 'hc', 'XLV', '醫療'],
  ['Energy', 'en', 'XLE', '能源'],
  ['Materials', 'mat', 'XLB', '原物料'],
  ['Utilities', 'ut', 'XLU', '公用事業'],
  ['Real Estate', 're', 'XLRE', '房地產'],
]
const GICS = new Set(SECTORS.map((s) => s[0]))
// Stocks outside the S&P 500 only carry Nasdaq's sector names.
/** Exchanges as TradingView names them, by the short names in Yahoo's answers. */
const VENUE = { NMS: 'NASDAQ', NGM: 'NASDAQ', NCM: 'NASDAQ', NYQ: 'NYSE', ASE: 'AMEX', PCX: 'AMEX', BTS: 'CBOE' }
const NASDAQ_TO_GICS = { Technology: 'Information Technology', Finance: 'Financials', Telecommunications: 'Communication Services', 'Basic Materials': 'Materials' }
export const sectorName = (g) => SECTORS.find((s) => s[0] === g)?.[3] ?? g ?? ''

const NaNs = (n) => new Float64Array(n).fill(NaN)
export const r1 = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : null)
export const r2 = (x) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : null)
export const pct = (a, b) => 100 * (a / b - 1)

// ---- calendar ---------------------------------------------------------------

const iso = (ms) => new Date(ms).toISOString().slice(0, 10)
const ms = (d) => Date.parse(d + 'T00:00:00Z')
export const addDays = (d, n) => iso(ms(d) + n * 864e5)
export const weekday = (d) => new Date(ms(d)).getUTCDay()
/** The Friday that closes the week a date falls in (Sat and Sun belong to the Friday before). */
export const fridayOf = (d) => { const w = weekday(d); return addDays(d, w === 6 ? -1 : w === 0 ? -2 : 5 - w) }

const nth = (y, m, wd, n) => { const f = `${y}-${String(m).padStart(2, '0')}-01`; return addDays(f, ((wd - weekday(f) + 7) % 7) + 7 * (n - 1)) }
const easter = (y) => {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, g = Math.floor((8 * b + 13) / 25)
  const h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  return `${y}-${String(Math.floor((h + l - 7 * m + 114) / 31)).padStart(2, '0')}-${String(((h + l - 7 * m + 114) % 31) + 1).padStart(2, '0')}`
}
const near = (d) => (weekday(d) === 6 ? addDays(d, -1) : weekday(d) === 0 ? addDays(d, 1) : d)
/** NYSE full-day holidays of a year. */
export const holidays = (y) => {
  const lastMon = (m, from) => { let d = `${y}-${m}-${from}`; while (weekday(d) !== 1) d = addDays(d, -1); return d }
  const ny = `${y}-01-01`
  return new Set([
    ...(weekday(ny) === 6 ? [] : [near(ny)]), nth(y, 1, 1, 3), nth(y, 2, 1, 3), addDays(easter(y), -2), lastMon('05', 31),
    ...(y >= 2022 ? [near(`${y}-06-19`)] : []), near(`${y}-07-04`), nth(y, 9, 1, 1), nth(y, 11, 4, 4), near(`${y}-12-25`),
  ])
}
/** Trading days from a to b, both included. `closed`: one-off closures. */
export const sessions = (a, b, closed = []) => {
  const out = [], off = new Set(closed), H = {}
  for (let d = a; d <= b; d = addDays(d, 1)) {
    const y = d.slice(0, 4), w = weekday(d)
    if (w && w < 6 && !(H[y] ??= holidays(+y)).has(d) && !off.has(d)) out.push(d)
  }
  return out
}

/** The last value before place t. */
const before = (x, t) => { let i = t - 1; while (i > 0 && !(x[i] === x[i])) i--; return x[i] }

// ---- rolling helpers (same results as pandas) ------------------------------

export const sma = (x, n) => {
  const o = NaNs(x.length); let s = 0, k = 0
  for (let i = 0; i < x.length; i++) {
    if (x[i] === x[i]) { s += x[i]; k++ }
    if (i >= n && x[i - n] === x[i - n]) { s -= x[i - n]; k-- }
    if (i >= n - 1 && k === n) o[i] = s / n
  }
  return o
}
/** ewm(span, adjust=False, min_periods=minp).mean() */
export const ema = (x, span, minp = 1) => {
  const o = NaNs(x.length), al = 2 / (span + 1); let v = NaN, w = 1, k = 0
  for (let i = 0; i < x.length; i++) {
    const c = x[i]
    if (v !== v) { if (c === c) { v = c; k = 1; w = 1 } } else { w *= 1 - al; if (c === c) { v = (w * v + al * c) / (w + al); w = 1; k++ } }
    if (k >= minp) o[i] = v
  }
  return o
}
const rollExt = (x, n, minp, better) => {
  const o = NaNs(x.length), q = []; let k = 0, head = 0
  for (let i = 0; i < x.length; i++) {
    if (x[i] === x[i]) { k++; while (q.length > head && !better(x[q[q.length - 1]], x[i])) q.pop(); q.push(i) }
    if (i >= n && x[i - n] === x[i - n]) k--
    while (q.length > head && q[head] <= i - n) head++
    if (k >= minp && q.length > head) o[i] = x[q[head]]
  }
  return o
}
const rollMax = (x, n, minp) => rollExt(x, n, minp, (a, b) => a > b)
const rollMin = (x, n, minp) => rollExt(x, n, minp, (a, b) => a < b)
/** rank(pct=True) * 100 with ties averaged, over [key, value] pairs with a real value. */
const pctRank = (pairs) => {
  const p = pairs.filter((e) => e[1] === e[1]).sort((a, b) => a[1] - b[1]), o = new Map()
  for (let i = 0; i < p.length;) {
    let j = i; while (j + 1 < p.length && p[j + 1][1] === p[i][1]) j++
    for (let k = i; k <= j; k++) o.set(p[k][0], (100 * ((i + j) / 2 + 1)) / p.length)
    i = j + 1
  }
  return o
}

// ---- one symbol on the market's calendar -------------------------------------

/** bars: {d:[iso], o,h,l,c,a,v}. Returns arrays on ix; `a` is dividend-adjusted and carried over up to 3 missing days. */
export const align = (bars, ix) => {
  const n = ix.length, o = { o: NaNs(n), h: NaNs(n), l: NaNs(n), c: NaNs(n), raw: NaNs(n), v: NaNs(n) }
  for (let i = 0, j = 0; i < n && j < bars.d.length;) {
    if (bars.d[j] < ix[i]) j++
    else if (bars.d[j] > ix[i]) i++
    else { o.o[i] = bars.o[j]; o.h[i] = bars.h[j]; o.l[i] = bars.l[j]; o.c[i] = bars.c[j]; o.raw[i] = bars.a[j]; o.v[i] = bars.v[j]; i++; j++ }
  }
  o.a = o.raw.slice()
  for (let i = 1, gap = 0; i < n; i++) { if (o.a[i] === o.a[i]) gap = 0; else if (++gap <= 3) o.a[i] = o.a[i - 1] }
  return o
}

const stockStats = (s) => {
  const n = s.c.length, ah = NaNs(n), al = NaNs(n)
  for (let i = 0; i < n; i++) { const k = s.raw[i] / s.c[i]; ah[i] = s.h[i] * k; al[i] = s.l[i] * k }
  const back = (m) => { const o = NaNs(n); for (let i = m; i < n; i++) o[i] = s.a[i] / s.a[i - m] - 1; return o }
  return { ...s, ah, al, s20: sma(s.a, 20), s50: sma(s.a, 50), s200: sma(s.a, 200), e21: ema(s.a, 21, 21), hi: rollMax(ah, 252, 227), lo: rollMin(al, 252, 227), r21: back(21), r63: back(63), r126: back(126), ret: back(1) }
}

// ---- market, sectors, industries, stocks -----------------------------------------

/**
 * Everything that needs every stock. Heavy work happens once; `at(t)` then gives the scan as of day t.
 * bars: Map symbol -> bars. members: [{symbol, index, from, to}]. info: Map symbol -> {name, sector, cap, dv, industry, spx}
 */
export const buildMarket = ({ bars, ix, members, info, themes, revenue }) => {
  const n = ix.length, S = new Map(), pos = new Map(ix.map((d, i) => [d, i]))
  for (const [k, b] of bars) S.set(k, stockStats(align(b, ix)))
  const spell = { SP500: new Map(), NDX: new Map() }
  for (const m of members) {
    if (!spell[m.index] || !S.has(m.symbol)) continue
    const f = spell[m.index].get(m.symbol) ?? new Uint8Array(n), s = S.get(m.symbol)
    for (let i = 0; i < n; i++) if (ix[i] >= (m.from || '0') && ix[i] < (m.to || '9') && s.raw[i] === s.raw[i]) f[i] = 1
    spell[m.index].set(m.symbol, f)
  }
  const spx = [...spell.SP500], big = new Map(spell.SP500)
  for (const [k, f] of spell.NDX) { const g = big.get(k); big.set(k, g ? g.map((v, i) => v | f[i]) : f) }
  const liquid = [...S.keys()].filter((k) => info.get(k)?.liquid)
  const sectorOf = (k) => { const i = info.get(k); return i ? (GICS.has(i.sector) ? i.sector : NASDAQ_TO_GICS[i.sector] ?? i.sector) : undefined }
  const base = (s, t) => s.a[t] >= 0.85 * s.hi[t] && s.a[t] > s.e21[t] && s.a[t] > s.s50[t]

  // Daily market series
  const D = { p20: NaNs(n), p50: NaNs(n), p200: NaNs(n), nh: NaNs(n), nl: NaNs(n), lead: NaNs(n), score: NaNs(n), adv: NaNs(n), count: NaNs(n) }
  const secCode = new Map(spx.map(([k]) => [k, SECTORS.findIndex((x) => x[0] === sectorOf(k))]))
  const sec20 = SECTORS.map(() => NaNs(n)), upShare = NaNs(n)
  for (let t = 0; t < n; t++) {
    const c = new Float64Array(12), up = new Float64Array(11), of = new Float64Array(11)
    for (const [k, f] of spx) {
      if (!f[t]) continue
      const s = S.get(k), a = s.a[t], j = secCode.get(k); c[11]++
      if (s.s20[t] === s.s20[t]) { c[1]++; if (j >= 0) of[j]++; if (a > s.s20[t]) { c[0]++; if (j >= 0) up[j]++ } }
      if (s.s50[t] === s.s50[t]) { c[3]++; if (a > s.s50[t]) c[2]++ }
      if (s.s200[t] === s.s200[t]) { c[5]++; if (a > s.s200[t]) c[4]++ }
      if (s.hi[t] === s.hi[t]) { c[7]++; if (s.ah[t] >= s.hi[t] * 0.9999) c[6]++ }
      if (s.lo[t] === s.lo[t]) { c[9]++; if (s.al[t] <= s.lo[t] * 1.0001) c[8]++ }
      if (s.ret[t] > 0) c[10]++; else if (s.ret[t] < 0) c[10] += 1e-6
    }
    D.count[t] = c[11]
    if (c[1]) D.p20[t] = (100 * c[0]) / c[1]
    if (c[3]) D.p50[t] = (100 * c[2]) / c[3]
    if (c[5]) D.p200[t] = (100 * c[4]) / c[5]
    if (c[7]) D.nh[t] = (100 * c[6]) / c[7]
    if (c[9]) D.nl[t] = (100 * c[8]) / c[9]
    const ups = Math.floor(c[10] + 1e-9), dn = Math.round((c[10] - ups) * 1e6)
    if (ups + dn) upShare[t] = ups / (ups + dn)
    let sc = 0; for (let j = 0; j < 11; j++) { sec20[j][t] = (100 * up[j]) / of[j]; sc += sec20[j][t] } D.score[t] = sc
    // leaders inside the S&P 500, ranked against S&P 500 + Nasdaq 100
    const rk = pctRank([...big].filter(([, f]) => f[t]).map(([k]) => [k, S.get(k).r63[t]]))
    let ld = 0, m = 0; for (const [k, f] of spx) if (f[t]) { const s = S.get(k); if (s.r63[t] === s.r63[t]) { m++; if (rk.get(k) >= 80 && base(s, t)) ld++ } }
    if (m) D.lead[t] = (100 * ld) / m
  }
  D.adv = ema(upShare, 10).map((x) => x * 100)
  const thrust = (t) => { if (!(D.adv[t] >= 61.5 && D.adv[t - 1] < 61.5)) return false; for (let i = Math.max(0, t - 10); i < t; i++) if (D.adv[i] <= 40) return true; return false }

  // Leaders of the wide list on a day: Set of symbols
  const memo = new Map()
  const ranks = (key, t) => pctRank(liquid.filter((k) => S.get(k).raw[t] === S.get(k).raw[t]).map((k) => [k, S.get(k)[key][t]]))
  const leaders = (t) => {
    if (!memo.has(t)) { const rk = ranks('r63', t); memo.set(t, new Set(liquid.filter((k) => { const s = S.get(k); return s.raw[t] === s.raw[t] && rk.get(k) >= 80 && base(s, t) }))) }
    return memo.get(t)
  }
  const spxLeaders = (t) => {
    const rk = pctRank([...big].filter(([, f]) => f[t]).map(([k]) => [k, S.get(k).r63[t]]))
    return new Set(spx.filter(([k, f]) => f[t] && rk.get(k) >= 80 && base(S.get(k), t)).map(([k]) => k))
  }

  /** New 52-week highs and lows on the wide list, and how many stocks pass the leader screen, for days from..to. */
  const wideDaily = (from, to) => {
    const o = { nh: [], nl: [], n: [] }
    for (let t = from; t <= to; t++) {
      let h = 0, l = 0
      for (const k of liquid) { const s = S.get(k); if (s.ah[t] >= s.hi[t] * 0.9999) h++; if (s.al[t] <= s.lo[t] * 1.0001) l++ }
      o.nh.push(h); o.nl.push(l); o.n.push(leaders(t).size)
    }
    return o
  }
  /** Stocks that made a 52-week high in days a+1..b: how they did from b to t. */
  const follow = (a, b, t) => {
    const q = liquid.filter((k) => { const s = S.get(k); for (let d = a + 1; d <= b; d++) if (s.ah[d] >= s.hi[d] * 0.9999) return true; return false }).map((k) => pct(S.get(k).a[t], S.get(k).a[b])).filter(Number.isFinite).sort((x, y) => x - y)
    if (!q.length) return { n: 0, up: null, med: null }
    const h = q.length >> 1
    return { n: q.length, up: r1((100 * q.filter((x) => x > 0).length) / q.length), med: r2(q.length % 2 ? q[h] : (q[h] + q[h - 1]) / 2) }
  }

  /** Equal-weight total return of a set of stocks from day a to day b, rebalanced daily, single days capped at +-50%. */
  const basket = (keys, member, a, b) => {
    let e = 1
    for (let t = a + 1; t <= b; t++) { let s = 0, m = 0; for (const k of keys) if (member(k, t - 1)) { const r = S.get(k).ret[t]; if (r === r) { s += Math.max(-0.5, Math.min(0.5, r)); m++ } } if (m) e *= 1 + s / m }
    return 100 * (e - 1)
  }
  const inSpx = (k, t) => !!spell.SP500.get(k)?.[t], inWide = (k, t) => { const v = S.get(k).raw[t]; return v === v }

  /** Leader counts by group, now against earlier days. backs: [t1week, t4weeks] */
  const groups = (keys, nameOf, member, lead, t, backs, min, weeks = []) => {
    const by = new Map(); for (const k of keys) if (member(k, t)) { const g = nameOf(k); if (g) (by.get(g) ?? by.set(g, []).get(g)).push(k) }
    const sets = [t, ...backs].map(lead), past = weeks.map((d) => [d, lead(d)]), mkt = backs.map((b) => basket(keys, member, b, t)), out = []
    for (const [g, q] of by) {
      if (q.length < min) continue
      const share = (i, d) => { let a = 0, m = 0; for (const k of q) if (member(k, d) && S.get(k).r63[d] === S.get(k).r63[d]) { m++; if (sets[i].has(k)) a++ } return m ? (100 * a) / m : NaN }
      const now = share(0, t), ago = backs.map((b, i) => share(i + 1, b)), rel = backs.map((b, i) => basket(q, member, b, t) - mkt[i])
      let ab = 0; for (const k of q) if (S.get(k).a[t] > S.get(k).s50[t]) ab++
      const h = past.map(([d, set]) => { const m = q.filter((k) => member(k, d)); return m.length ? Math.round((100 * m.filter((k) => set.has(k)).length) / m.length) : null })
      out.push({ g, n: q.filter((k) => S.get(k).r63[t] === S.get(k).r63[t]).length, k: q.filter((k) => sets[0].has(k)).length, now: r1(now), w1: r1(ago[0]), w4: r1(ago[1]), p50: r1((100 * ab) / q.length), rel1: r2(rel[0]), rel4: r2(rel[1]), ...(h.length ? { h } : {}) })
    }
    return out
  }

  const dual = new Set(['GOOGL', 'GOOG', 'FOX', 'FOXA', 'NWS', 'NWSA']) // the screener gives each share class the whole company's value
  /** Each index member's share of the index by market value (m, percent), its own week (w) and the percentage points it added (c). Estimated. */
  const weights = (t, w1) => {
    const wk = (k) => pct(S.get(k).c[t], S.get(k).c[w1]), capAt = (k) => { const c = info.get(k)?.cap; return c ? ((dual.has(k) ? c / 2 : c) * S.get(k).c[w1]) / S.get(k).c[n - 1] : NaN }
    const caps = spx.filter(([, f]) => f[t]).map(([k]) => k).filter((k) => Number.isFinite(wk(k))).map((k) => [k, capAt(k)]).filter((x) => x[1] > 0), tot = caps.reduce((a, x) => a + x[1], 0)
    return caps.map(([k, c]) => ({ s: k, w: r2(wk(k)), c: (c / tot) * wk(k), m: (100 * c) / tot }))
  }

  /** The whole scan as of day index t. weekEnds: day indexes of each week's last session, oldest first, ending with t. */
  const at = (t, weekEnds) => {
    const back = (k) => weekEnds[weekEnds.length - 1 - k], w1 = back(1), w4 = back(4), mon = w1 + 1
    const read = (i) => Object.fromEntries([...['p20', 'p50', 'p200', 'nh', 'nl', 'lead', 'adv'].map((k) => [k, r1(D[k][i])]), ['score', Math.round(D.score[i])]])
    const lastDay = (test) => { for (let i = t; i > t - 260 && i > 0; i--) if (test(i)) return ix[i]; return null }
    const state = D.p20[t] <= 20 ? 'washout' : D.p50[t] < 40 ? 'weak' : D.p50[t] > 65 ? 'strong' : 'mixed'

    // The week inside the index
    const spy = S.get('SPY'), wk = (k) => pct(S.get(k).c[t], S.get(k).c[w1]), memb = spx.filter(([, f]) => f[t]).map(([k]) => k).filter((k) => Number.isFinite(wk(k)))
    const mv = memb.map((k) => ({ s: k, w: wk(k) })).sort((a, b) => b.w - a.w), vals = mv.map((x) => x.w), sw = wk('SPY'), h = vals.length >> 1
    const con = weights(t, w1).sort((a, b) => b.c - a.c)
    const bySec = SECTORS.map(([g, , , zh]) => ({ zh, c: r2(con.filter((x) => sectorOf(x.s) === g).reduce((a, x) => a + x.c, 0)) })).sort((a, b) => b.c - a.c)
    const tidy = (x) => ({ s: x.s, n: info.get(x.s)?.name ?? x.s, w: r2(x.w), c: x.c === undefined ? undefined : r2(x.c) })
    const week = { n: memb.length, up: r1((100 * vals.filter((x) => x > 0).length) / vals.length), beat: r1((100 * vals.filter((x) => x > sw).length) / vals.length), median: r2(vals.length % 2 ? vals[h] : (vals[h] + vals[h - 1]) / 2), best: mv.slice(0, 8).map(tidy), worst: mv.slice(-8).reverse().map(tidy), sectors: con.length ? bySec : [], sum: r2(con.reduce((a, x) => a + x.c, 0)), push: con.slice(0, 6).map(tidy), drag: con.slice(-6).reverse().map(tidy) }

    const secs = groups(spx.map(([k]) => k), sectorOf, inSpx, spxLeaders, t, [w1, w4], 5).filter((x) => GICS.has(x.g)).map((x) => { const i = SECTORS.findIndex((s) => s[0] === x.g); return { ...x, g: SECTORS[i][3], id: SECTORS[i][1], etf: SECTORS[i][2], p20: r1(sec20[i][t]), p20w: r1(sec20[i][w1]) } })
    const inds = groups(liquid, (k) => info.get(k)?.industry, inWide, leaders, t, [w1, w4], 10, weekEnds.slice(-8)).sort((a, b) => b.now - a.now || b.n - a.n)
    const themesOut = themes.map(([g, q0]) => {
      const q = q0.filter((k) => S.has(k) && info.get(k)?.liquid && inWide(k, t)); if (q.length < 4) return null
      const cnt = (d) => q.filter((k) => leaders(d).has(k)).length, avg = (b) => q.reduce((a, k) => a + pct(S.get(k).a[t], S.get(k).a[b]), 0) / q.length
      return { g, n: q.length, k: cnt(t), k1: cnt(w1), k4: cnt(w4), rel1: r2(avg(w1) - pct(spy.a[t], spy.a[w1])), rel4: r2(avg(w4) - pct(spy.a[t], spy.a[w4])), who: q.filter((k) => leaders(t).has(k)).sort((a, b) => S.get(b).r63[t] - S.get(a).r63[t]) }
    }).filter(Boolean).sort((a, b) => b.k / b.n - a.k / a.n || b.n - a.n)

    // Leader stocks
    const L = leaders(t), prev = leaders(w1), rk = ['r21', 'r63', 'r126'].map((k) => ranks(k, t))
    const stocks = [...L].map((k) => {
      const s = S.get(k), i = info.get(k); let adr = 0, m = 0, dv = 0, dm = 0
      for (let d = t - 19; d <= t; d++) if (s.h[d] === s.h[d]) { adr += s.h[d] / s.l[d] - 1; m++ }
      for (let d = t - 62; d <= t; d++) if (s.v[d] === s.v[d] && s.c[d] === s.c[d]) { dv += s.v[d] * s.c[d]; dm++ }
      if (m < 20) return null
      let top = 0, dd = 0; for (let d = t - 62; d <= t; d++) { if (s.a[d] > top) top = s.a[d]; if (top && s.a[d] / top - 1 < dd) dd = s.a[d] / top - 1 }
      // where it stands among its averages of 10, 20 and 50 days, from the same prices as the close-up (Plan.short)
      const days = []; for (let d = t; d >= 0 && days.length < 51; d--) if (s.c[d] === s.c[d]) days.unshift([ix[d], ...[s.o, s.h, s.l, s.c].map((v) => r2(v[d]))])
      const av = Plan.short(days)
      let wks = 1; while (wks < weekEnds.length - 1 && wks < 26 && leaders(back(wks)).has(k)) wks++
      let nd = 1; while (nd < 20 && leaders(t - nd).has(k)) nd++ // sessions on the list without a break
      const rs = rk.map((q) => q.get(k)), ok = rs.filter((x) => x !== undefined), rev = revenue?.(k, ix[t])
      return { s: k, n: i.name, i: i.industry ?? '', g: sectorName(sectorOf(k)), c: r2(s.c[t]), d1: r2(pct(s.c[t], before(s.c, t))), w: r2(pct(s.a[t], s.a[w1])), rs1: Math.floor(rs[0]), rs3: Math.floor(rs[1]), rs6: rs[2] === undefined ? null : Math.floor(rs[2]), rs: r1(ok.reduce((a, b) => a + b, 0) / ok.length), off: r1(pct(s.a[t], s.hi[t])), dd: r1(100 * dd), adr: r1((100 * adr) / m), av, dv: Math.round(dv / dm / 1e6), wks, nd, sp: inSpx(k, t) ? 1 : 0, rev: rev?.yoy ?? null, q: rev?.q ?? null, ...(VENUE[bars.get(k).x] ? { x: VENUE[bars.get(k).x] } : {}) }
    }).filter(Boolean).sort((a, b) => b.rs - a.rs)
    const gone = [...prev].filter((k) => !L.has(k)).map((k) => ({ s: k, n: info.get(k).name, i: info.get(k).industry ?? '', c: r2(S.get(k).c[t]), w: r2(pct(S.get(k).a[t], S.get(k).a[w1])) })).sort((a, b) => a.w - b.w)
    const gridWeeks = weekEnds.slice(-26)
    const grid = { d: gridWeeks.map((i) => ix[i]), rows: SECTORS.map(([, id, , zh], j) => ({ id, zh, v: gridWeeks.map((i) => Math.round(sec20[j][i])) })), score: gridWeeks.map((i) => Math.round(D.score[i])), spx: gridWeeks.map((i) => Math.round(D.p20[i])) }
    return {
      state, now: read(t), w1: read(w1), w4: read(w4), n: Math.round(D.count[t]), wide: liquid.filter((k) => inWide(k, t)).length,
      thrust: lastDay(thrust), wash: lastDay((i) => D.p20[i] <= 20), thrustWeek: ix.slice(mon, t + 1).some((d) => thrust(pos.get(d))), washWeek: ix.slice(mon, t + 1).some((d) => D.p20[pos.get(d)] <= 20),
      week, follow: { ...follow(back(2), w1, t), spy: r2(pct(spy.a[t], spy.a[w1])) }, spyDd: (() => { let top = 0, dd = 0; for (let d = t - 62; d <= t; d++) { if (spy.a[d] > top) top = spy.a[d]; if (spy.a[d] / top - 1 < dd) dd = spy.a[d] / top - 1 } return r1(100 * dd) })(),
      sectors: secs, industries: inds, themes: themesOut, stocks, gone, fresh: stocks.filter((x) => x.wks === 1).length, grid,
    }
  }
  /**
   * Every stock behind the sector, industry and theme tables of a finished scan M, and those that lead or led last week. One row per stock:
   * [symbol, industry no., sector no., close, week %, four weeks %, rank among all stocks, rank inside the index, % off the 52-week high, marks, points added to the index, % of the index]
   * Ranks are the share of stocks with a smaller three-month gain. Marks add up: 1 within 15% of the high, 2 above the 21-day EMA, 4 above the 50-day line, 8 above the 20-day line, 16 too new to have one.
   * A leader has a rank of 80 or more and marks 1, 2 and 4, so these rows give the same counts as the tables.
   */
  const detail = (t, weekEnds, M) => {
    const w1 = weekEnds[weekEnds.length - 2], w4 = weekEnds[weekEnds.length - 5], ind = M.industries.map((x) => x.g), no = new Map(ind.map((g, i) => [g, i])), sec = SECTORS.map((x) => x[2])
    const inTheme = Object.fromEntries(themes.filter(([g]) => M.themes.some((x) => x.g === g)).map(([g, q]) => [g, q.filter((k) => S.has(k) && info.get(k)?.liquid && inWide(k, t))]))
    const wide = ranks('r63', t), index = pctRank([...big].filter(([, f]) => f[t]).map(([k]) => [k, S.get(k).r63[t]])), add = new Map(weights(t, w1).map((x) => [x.s, x])), whole = (x) => (Number.isFinite(x) ? Math.floor(x) : null)
    const indOf = (k) => (info.get(k)?.liquid && inWide(k, t) ? no.get(info.get(k).industry) ?? -1 : -1), secOf = (k) => (inSpx(k, t) ? SECTORS.findIndex((x) => x[0] === sectorOf(k)) : -1), listed = new Set([...Object.values(inTheme).flat(), ...leaders(t), ...leaders(w1)])
    const rows = [...S.keys()].filter((k) => listed.has(k) || indOf(k) >= 0 || secOf(k) >= 0).sort().map((k) => {
      const s = S.get(k), a = s.a[t], x = add.get(k)
      return [k, indOf(k), secOf(k), r2(s.c[t]), r1(pct(a, s.a[w1])), r1(pct(a, s.a[w4])), whole(wide.get(k)), secOf(k) < 0 ? null : whole(index.get(k)), r1(pct(a, s.hi[t])), (a >= 0.85 * s.hi[t] ? 1 : 0) + (a > s.e21[t] ? 2 : 0) + (a > s.s50[t] ? 4 : 0) + (a > s.s20[t] ? 8 : 0) + (s.s20[t] === s.s20[t] ? 0 : 16), x ? Math.round(x.c * 1000) / 1000 : null, x ? r2(x.m) : null]
    })
    return { sec, ind, themes: inTheme, rows }
  }
  return { D, S, at, detail, leaders, wideDaily, follow, spx, sec20, thrust, groups, spxLeaders, sectorOf, liquid, inSpx, inWide, info }
}

// ---- ETFs: strength scores and weekly rotation ------------------------------------------

export const LEGS = { a: [8, 16, 32], b: [40, 80, 160] }
/** Half the return over the short leg, a quarter each over the other two. In percent, dividends included. */
export const strength = (a, t, legs) => { if (t < legs[2]) return NaN; return [0.5, 0.25, 0.25].reduce((s, w, i) => s + w * pct(a[t], a[t - legs[i]]), 0) }

/** Weekly RS-Ratio and RS-Momentum against SPY: 3-week EMA of ETF/SPY over its own 10-week mean, and that ratio's week-on-week change. SPY = 100. */
export const rotation = (a, spy, weekEnds) => {
  const rs = Float64Array.from(weekEnds, (t) => a[t] / spy[t]), f = ema(rs, 3), m = sma(f, 10)
  return weekEnds.map((_, i) => { const x = (100 * f[i]) / m[i], p = (100 * f[i - 1]) / m[i - 1]; return [x, (100 * x) / p] })
}
/** The same by day, as StockCharts draws it: the 10-day mean of ETF/SPY over its 30-day mean, and that over its own 9-day mean, for the last days up to t. Null when prices are missing. */
export const turning = (a, spy, t, days = 10) => {
  const rs = (i) => a[i] / spy[i], mean = (f, i, n) => { let s = 0; for (let k = i - n + 1; k <= i; k++) s += f(k); return s / n }, x = (i) => (100 * mean(rs, i, 10)) / mean(rs, i, 30)
  const p = Array.from({ length: days }, (_, k) => { const i = t - days + 1 + k, v = x(i); return [r2(v), r2((100 * v) / mean(x, i, 9))] }); return p.every((q) => q[0] !== null && q[1] !== null) ? p : null
}
export const quadrant = ([x, y]) => (!Number.isFinite(x + y) ? null : x >= 100 ? (y >= 100 ? 'lead' : 'weak') : y >= 100 ? 'imp' : 'lag')

export const scanEtfs = ({ list, bars, ix, t, weekEnds, tail = 8 }) => {
  const A = new Map(), get = (s) => { if (!A.has(s) && bars.has(s)) { const x = align(bars.get(s), ix); for (let i = 1, g = 0; i < ix.length; i++) { if (x.raw[i] === x.raw[i]) g = 0; else if (++g <= 5) x.a[i] = x.a[i - 1] } A.set(s, x) } return A.get(s) }
  const spy = get('SPY'), prior = weekEnds.slice(-5, -1).reverse(), w1 = prior[0], w4 = prior[3], rows = [], rrg = [], rrgd = [], late = []
  for (const e of list) {
    const x = get(e.s); if (!x || !Number.isFinite(x.a[t])) { late.push(e.s); continue }
    if (!(x.raw[t] === x.raw[t])) late.push(e.s)
    let hi = -Infinity; for (let i = Math.max(0, t - 251); i <= t; i++) if (x.h[i] > hi) hi = x.h[i]
    const row = { s: e.s, n: e.n, g: e.g, c: r2(x.c[t]), off: r1(pct(x.c[t], hi)), d1: r2(pct(x.c[t], before(x.c, t))), w: r2(pct(x.a[t], x.a[w1])), wp: r2(pct(x.c[t], x.c[w1])), w4: r2(pct(x.a[t], x.a[w4])) }
    for (const k of ['a', 'b']) row[k] = [t, ...prior].map((i) => r1(strength(x.a, i, LEGS[k])))
    const pts = e.s === 'SPY' ? null : rotation(x.a, spy.a, weekEnds)
    if (pts) { row.q = quadrant(pts[pts.length - 1]); row.q1 = quadrant(pts[pts.length - 2]) }
    rows.push(row)
    if (pts && /broad|style|spdr/.test(e.g)) { const p = pts.slice(-tail).filter((v) => Number.isFinite(v[0] + v[1])).map((v) => [r2(v[0]), r2(v[1])]); if (p.length) rrg.push({ s: e.s, n: e.n, g: e.g, p }); const l = turning(x.a, spy.a, t); if (l) rrgd.push({ s: e.s, p: l }) }
  }
  return { rows, rrg, rrgd, late, get }
}

// ---- one ticker for the watchlist and the index table ---------------------------------------

const mean = (x, t, n) => { let s = 0; for (let i = t - n + 1; i <= t; i++) { if (!(x[i] === x[i])) return NaN; s += x[i] } return s / n }
/** Price-based numbers (as quoted, dividends not added back) for the week that ends on day t. */
export const ticker = (x, ix, t, weekEnds) => {
  let e = t; while (e > 0 && !(x.c[e] === x.c[e])) e-- // the listing may trade on another calendar
  const w = (k) => weekEnds[weekEnds.length - 1 - k], prevClose = (i) => { while (i > 0 && !(x.c[i] === x.c[i])) i--; return x.c[i] }
  const span = (a, b) => { let o = NaN, h = -Infinity, l = Infinity, c = NaN; for (let i = a; i <= b; i++) if (x.c[i] === x.c[i]) { if (!(o === o)) o = x.o[i]; h = Math.max(h, x.h[i]); l = Math.min(l, x.l[i]); c = x.c[i] } return c === c ? [r2(o), r2(h), r2(l), r2(c)] : null }
  const wk = span(w(1) + 1, t); if (!wk) return null
  let real = false; for (let i = w(1) + 1; i <= t; i++) if (x.h[i] > x.l[i]) real = true // some listings only carry a close
  if (!real) wk[0] = wk[1] = wk[2] = null
  let hi = -Infinity; for (let i = Math.max(0, t - 251); i <= t; i++) if (x.h[i] > hi) hi = x.h[i]
  const y0 = ix.findIndex((d) => d.slice(0, 4) === ix[t].slice(0, 4)) - 1
  const ch = (b) => r2(pct(x.c[e], prevClose(b)))
  return { d: ix[e], o: wk[0], h: wk[1], l: wk[2], c: wk[3], d1: ch(e - 1), w: ch(w(1)), w4: ch(w(4)), w13: weekEnds.length > 13 ? ch(w(13)) : null, ytd: y0 >= 0 ? ch(y0) : null, off: r1(pct(x.c[e], hi)), ma20: r2(mean(x.c, e, 20)), ma50: r2(mean(x.c, e, 50)), ma100: r2(mean(x.c, e, 100)), ma200: r2(mean(x.c, e, 200)), dc: ix.slice(w(1) + 1, t + 1).map((d, i) => r2(x.c[w(1) + 1 + i])), wc: weekEnds.slice(-52).map((i) => r2(prevClose(i))) }
}

// ---- volume at price, one day at a time. Adding days up and the value area are in assets/volume.js, which the page uses too ------------------

/** One short bar with several times the volume of both its neighbours is a block or a late report, not trading at that price. It gets their average. */
const calm = (bars) => { const usual = bars.reduce((s, b) => s + b[2], 0) / bars.length; return bars.map((b, i) => { const p = bars[i - 1], n = bars[i + 1]; return p && n && b[2] > 3 * usual && b[2] > 3 * Math.max(p[2], n[2]) ? [b[0], b[1], (p[2] + n[2]) / 2] : b }) }
/** A day of data/days.js: [number of the first half dollar, volume in each half dollar from there up, in 10,000 shares]. */
export const dayVolume = (bars) => { const [lo, v] = Volume.pour(calm(bars), Volume.HALF); return [lo, ...v.map((x) => Math.round(x / 1e4))] }

const median = (x) => { const s = [...x].sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : null }
/**
 * A day's hourly bars inside the day's own range, or null when they are missing or cover only a part of the day.
 * After some events (a spin-off, a new ratio of depositary shares) Yahoo restates the hourly prices and not the daily ones; the middle of the day says by how much. Of a few listings it only has a close for the day, and then the hours stand as they are.
 */
const wholeHours = (bars, h, l) => {
  if (!bars?.length) return null; if (h === l) return bars; const a = Math.max(...bars.map((b) => b[0])), z = Math.min(...bars.map((b) => b[1])), m = (h + l) / (a + z), f = Math.abs(m - 1) > 0.03 ? m : 1
  return (a - z) * f < 0.8 * (h - l) ? null : bars.map(([x, y, n]) => [Math.min(h, x * f), Math.max(l, y * f), n]).filter(([x, y]) => x >= y)
}
/**
 * The volume profile of one stock over a stretch of days, as data/weeks/*.charts.js keeps it: [number of the first step, step, first step of the value area, fullest step, last step, volume in each step...], the fullest step at 99.
 * days: [[day, high, low, volume], ...]. hours: Map day -> [[high, low, volume], ...]. A day without hourly bars counts as spread evenly from its low to its high.
 * Hourly volume leaves out the auctions, and Yahoo does not restate it for splits: what the days around usually have to spare, compared with the day's own volume, puts it on one scale.
 */
export const stockProfile = (days, hours) => {
  const got = days.map(([d, h, l]) => wholeHours(hours?.get(d), h, l)), spare = days.map((r, i) => { const s = got[i]?.reduce((q, b) => q + b[2], 0); return s && r[3] ? r[3] / s : null }), usual = (i) => median(spare.slice(Math.max(0, i - 5), i + 6).filter(Boolean)) ?? 1
  const bars = days.flatMap(([, h, l, v], i) => (got[i]?.length ? calm(got[i]).map(([x, y, n]) => [x, y, n * usual(i)]) : v > 0 ? [[h, l, v]] : [])); if (!bars.length) return null
  const step = Volume.stepOf(Math.max(...days.map((r) => r[1])) - Math.min(...days.map((r) => r[2]))), [lo, v] = Volume.pour(bars, step), top = Math.max(...v)
  return [lo, step, ...Volume.area(v), ...v.map((x) => Math.round((99 * x) / top))]
}

// ---- Fed funds futures -> meeting odds (the method CME describes for FedWatch) ------------------------

const daysIn = (k) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7), 0)).getUTCDate()
export const addMonths = (k, n) => { const m = +k.slice(0, 4) * 12 + +k.slice(5, 7) - 1 + n; return `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}` }
/**
 * price: {'2027-01': 95.83, ...} settlement by contract month. meetings: decision days. lo: lower end of today's target range in bp.
 * effr: today's effective rate, used only when no contract covers the month before a meeting.
 * Returns [[meeting day, {lower bound in bp: percent}], ...]
 */
export const meetingOdds = ({ price, meetings, day, lo, effr }) => {
  const avg = (k) => 100 - price[k], has = (k) => price[k] > 0, on = new Map(meetings.map((d) => [d.slice(0, 7), +d.slice(8)]))
  const own = (k) => { const n = daysIn(k), d = on.get(k); return (avg(k) - (end(k) * (n - d)) / n) / (d / n) }
  const end = (k) => { const x = addMonths(k, 1); return on.has(x) ? own(x) : avg(x) }
  const start = (k) => { const p = addMonths(k, -1); return on.has(p) ? own(k) : has(p) ? avg(p) : effr ?? own(k) }
  let dist = new Map([[lo, 1]]); const out = []
  for (const m of meetings.filter((d) => d > day).sort()) {
    const steps = (end(m.slice(0, 7)) - start(m.slice(0, 7))) / 0.25; if (!Number.isFinite(steps)) break
    const f = Math.floor(steps), q = steps - f, next = new Map()
    for (const [r, p] of dist) { next.set(r + 25 * f, (next.get(r + 25 * f) ?? 0) + p * (1 - q)); next.set(r + 25 * f + 25, (next.get(r + 25 * f + 25) ?? 0) + p * q) }
    dist = next; out.push([m, Object.fromEntries([...dist].filter(([, p]) => p > 0.0005).sort((a, b) => a[0] - b[0]).map(([r, p]) => [r, r1(100 * p)]))])
  }
  return out
}
