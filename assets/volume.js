// Days of trading: how the data files keep them, the volume at each price, and the average of weekly closes. The page and scripts/ both use this file, so there is one way of counting.
//
// Three places hold days. data/days.js has SPY and QQQ for five years, to move through. data/weeks/*.charts.js has the last six months of each week's leaders and holdings, with a volume profile from hourly bars. data/prices/ has two years of every stock and ETF, without one.
//
// A day, as data/days.js keeps it: [date, open, high, low, close, grade, ...]
//   grade "f" or "h": worked out from five-minute or hourly bars. Then the number of the first half dollar that was traded, and the volume in each half dollar from there up.
//   grade "d": no bars inside the day. Then the day's volume, which counts as spread evenly from its low to its high.
// Volumes are in units of 10,000 shares.
globalThis.Volume = (() => {
  const HALF = 0.5
  /** Number of the first step, and the volume in each step from there up. bars: [[high, low, volume], ...]; a bar's volume is spread evenly between its low and its high. */
  const pour = (bars, step) => {
    const lo = Math.floor(Math.min(...bars.map((b) => b[1])) / step), v = new Array(Math.floor(Math.max(...bars.map((b) => b[0])) / step) - lo + 1).fill(0)
    for (const [h, low, n] of bars) {
      const a = low / step - lo, z = h / step - lo; if (z - a < 1e-6) { v[Math.floor(a)] += n; continue }
      for (let i = Math.floor(a); i < v.length && i < z; i++) v[i] += (n * (Math.min(z, i + 1) - Math.max(a, i))) / (z - a)
    }
    return [lo, v]
  }
  /** The step for a stock's profile: the smallest of 0.01, 0.02, 0.05, 0.1, 0.2... that cuts its range into 60 steps or fewer. Finer ones would only show how the hours were cut, not where the stock was traded. */
  const stepOf = (range) => { let k = 0.01; for (;;) { for (const m of [1, 2, 5]) if (range <= 60 * k * m + 1e-9) return Math.round(k * m * 100) / 100; k *= 10 } }

  /** The fullest step, and the first and last step of the value area: it grows from the fullest one, two steps up or two steps down, whichever holds more, until 70% of the volume is inside. */
  const area = (v) => {
    const all = v.reduce((x, y) => x + y, 0), top = v.indexOf(Math.max(...v)), n = (i) => v[i] ?? 0; let a = top, z = top, s = v[top]; if (!all) return null
    while (s < 0.7 * all) { const up = n(z + 1) + n(z + 2), down = n(a - 1) + n(a - 2); if (z < v.length - 1 && (up >= down || !a)) { s += up; z = Math.min(v.length - 1, z + 2) } else { s += down; a = Math.max(0, a - 2) } }
    return [a, top, z]
  }
  /** {lo, step, v: volume in each step from lo up, all, va: [VAL, POC, VAH]}. lo: the number of the first step. POC is the middle of the fullest step. */
  const profile = (lo, step, v, [a, top, z] = area(v) ?? []) => { const p = (n) => Math.round((lo + n) * step * 1e4) / 1e4; return a === undefined ? null : { lo: p(0), step, v, all: v.reduce((x, y) => x + y, 0), va: [p(a), p(top + 0.5), p(z + 1)] } }

  /**
   * What hourly bars tell about six months of a stock, for use on any other stretch: {from, to, p, lean}. p: the profile as stockProfile gives it. rows: the days it was made from.
   * lean(x, y): how many times as much was traded between two prices as an even spread of every day's volume would put there.
   */
  const known = (p, rows) => {
    const step = p[1], share = (v) => { const all = v.reduce((x, y) => x + y, 0); let s = 0; return [0, ...v.map((x) => (s += x) / all)] }, l = rows.filter((r) => r[5] > 0).map((r) => [r[2], r[3], r[5]]), span = { from: rows[0][0], to: rows.at(-1)[0], p }; if (!l.length) return { ...span, lean: () => 1 } // a listing without daily volumes
    const [lo, d] = pour(l, step), real = share(p.slice(5)), even = share(d)
    const below = (c, first, x) => { const i = Math.max(0, Math.min(c.length - 1, x / step - first)), k = Math.floor(i); return c[k] + ((c[k + 1] ?? 1) - c[k]) * (i - k) }
    return { ...span, lean: (x, y) => { const e = below(even, lo, y) - below(even, lo, x); return e > 1e-9 ? (below(real, p[0], y) - below(real, p[0], x)) / e : 1 } }
  }
  /**
   * The profile of a stretch of days of which only the volume is known: each day's is spread evenly from its low to its high.
   * six: what is known about six months (see above). Over exactly those days it is the profile itself, and other stretches lean the way it does. Without it the levels are off by 1 to 2% of the price on average, with it by about half of that.
   * rows: [[date, open, high, low, close, volume], ...]
   */
  const rough = (rows, six) => {
    const bars = (l) => l.map((r) => [r[2], r[3], r[5]]), l = rows.filter((r) => r[5] > 0); if (six && rows[0][0] === six.from && rows.at(-1)[0] === six.to) return profile(six.p[0], six.p[1], six.p.slice(5), six.p.slice(2, 5)); if (!l.length) return null
    const step = stepOf(Math.max(...rows.map((r) => r[2])) - Math.min(...rows.map((r) => r[3]))), [lo, v] = pour(bars(l), step), q = six ? l.filter((r) => r[0] >= six.from && r[0] <= six.to) : []
    if (q.length) { const [first, w] = pour(bars(q), step); w.forEach((n, i) => { const k = first + i; v[k - lo] += n * (six.lean(k * step, (k + 1) * step) - 1) }) }
    return profile(lo, step, v)
  }

  /** The volume profile of a list of days. */
  const at = (days, step = HALF) => {
    const m = step / HALF; let lo = Infinity, hi = -Infinity
    for (const r of days) { const a = r[5] === 'd' ? Math.floor(r[3] / HALF) : r[6], z = r[5] === 'd' ? Math.floor(r[2] / HALF) : r[6] + r.length - 8; if (a < lo) lo = a; if (z > hi) hi = z }
    if (!(hi >= lo)) return null
    lo = Math.floor(lo / m); const v = new Array(Math.floor(hi / m) - lo + 1).fill(0)
    for (const r of days) {
      if (r[5] !== 'd') { for (let i = 7; i < r.length; i++) v[Math.floor((r[6] + i - 7) / m) - lo] += r[i]; continue }
      const a = r[3] / step - lo, z = r[2] / step - lo; if (z - a < 1e-6) { v[Math.floor(a)] += r[6]; continue }
      for (let i = Math.floor(a); i < v.length && i < z; i++) v[i] += (r[6] * (Math.min(z, i + 1) - Math.max(a, i))) / (z - a)
    }
    return profile(lo, step, v)
  }

  /** Steps of a dollar over months, half a dollar over weeks. */
  const stepFor = (n) => (n > 40 ? 2 * HALF : HALF)

  /**
   * The last four weeks, this week and last week, for a list of days that ends in the week of a given Friday.
   * Only from five-minute bars: over so few days an hourly bar is too coarse, so without them a stretch is null.
   */
  const weeks = (days, friday) => {
    const monday = (k) => new Date(Date.parse(friday) - (4 + 7 * k) * 864e5).toISOString().slice(0, 10), cut = (from, to) => { const l = days.filter((r) => r[0] >= from && r[0] < to); return l.length && l.every((r) => r[5] === 'f') ? l : null }
    return { w4: cut(monday(3), monday(-1)), w1: cut(monday(0), monday(-1)), w0: cut(monday(1), monday(0)) }
  }

  /** The number of the week, Monday to Sunday, that a day is in. */
  const weekOf = (r) => Math.floor((Date.parse(r[0]) / 864e5 + 3) / 7)

  /**
   * The average of the last k weekly closes; the week that a list ends in counts with its latest close.
   * v: a value per day, straight from one week's end to the next, as a weekly chart draws it. week: for each day, the value of the week it is in. Null before there are k weeks.
   */
  const weekMean = (days, k) => {
    const w = days.map(weekOf), ends = days.map((_, i) => i).filter((i) => w[i] !== w[i + 1]), v = days.map(() => null), week = [...v]; let sum = 0, was = null
    ends.forEach((e, j) => {
      sum += days[e][4] - (j >= k ? days[ends[j - k]][4] : 0); if (j < k - 1) return
      const now = sum / k, from = ends[j - 1] ?? -1; for (let i = from + 1; i <= e; i++) { week[i] = now; if (was !== null) v[i] = was + ((now - was) * (i - from)) / (e - from) }
      v[e] = was = now
    })
    return { v, week }
  }

  /** Six months: the candles of a chart that stands still. The closes of `BEFORE` days in front of them are there for the averages. */
  const CANDLES = 130, BEFORE = 199, KEEP = 505
  /** data/prices/ is cut into this many files, so that a look at one stock takes one small download. The name of a stock says which file. */
  const SHELVES = 48, shelf = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) % SHELVES, nameOf = (i) => String(i).padStart(2, '0')
  /**
   * A stock's days in short: whole cents, each counted from the number before it.
   * c: closes before the candles. b: four numbers a candle, from the last close to the open, from the body up to the high, from the body down to the low, from the open to the close. v, if asked for: a unit, and the volume of each candle in it, to about three figures. no: the sessions it did not trade in, by their place in `sessions`.
   * rows: [[date, open, high, low, close, volume], ...], in order, the last ones of the list `sessions`. candles: how many of the last days keep more than their close.
   */
  const pack = (rows, sessions, { candles = CANDLES, volume = false } = {}) => {
    const n = (x) => Math.round(x * 100), c = [], b = [], have = new Set(rows.map((r) => r[0])), no = sessions.flatMap((d, i) => (d > rows[0][0] && !have.has(d) ? [i] : [])); let was = 0
    rows.forEach((r, i) => { const [o, h, l, k] = r.slice(1, 5).map(n); if (i < rows.length - candles) c.push(k - was); else b.push(o - was, h - Math.max(o, k), Math.min(o, k) - l, k - o); was = k })
    const vol = rows.slice(c.length).map((r) => r[5] || 0), u = 10 ** Math.max(0, Math.floor(Math.log10([...vol].sort((x, y) => x - y)[vol.length >> 1] || 1)) - 2)
    return { c, b, ...(volume ? { v: [u, ...vol.map((x) => Math.round(x / u))] } : {}), ...(no.length ? { no } : {}) }
  }
  /** Back to rows. A day from before the candles has its close four times. */
  const unpack = ({ c, b, v, no = [] }, sessions) => {
    const skip = new Set(no); let was = 0
    return sessions.filter((_, i) => !skip.has(i)).slice(-(c.length + b.length / 4)).map((d, i) => {
      if (i < c.length) { was += c[i]; return [d, ...Array(4).fill(was / 100)] }
      const j = 4 * (i - c.length), o = was + b[j], k = o + b[j + 3]; was = k; return [d, o / 100, (Math.max(o, k) + b[j + 1]) / 100, (Math.min(o, k) - b[j + 2]) / 100, k / 100, ...(v ? [v[i - c.length + 1] * v[0]] : [])]
    })
  }

  /** What else a year of candles tells: mean day's range over 20 days in %, traded per day over three months in millions, deepest fall from a high in three months in %. */
  const traits = (rows) => {
    const l = rows.slice(-63), m = rows.slice(-20); let top = 0, dd = 0; for (const r of l) { top = Math.max(top, r[4]); dd = Math.min(dd, r[4] / top - 1) }
    return { adr: (100 * m.reduce((a, r) => a + r[2] / r[3] - 1, 0)) / m.length, dv: l.reduce((a, r) => a + (r[5] || 0) * r[4], 0) / l.length / 1e6, dd: 100 * dd }
  }

  return { HALF, CANDLES, BEFORE, KEEP, SHELVES, shelf, nameOf, pour, stepOf, area, profile, known, rough, at, stepFor, weeks, weekOf, weekMean, pack, unpack, traits }
})()
