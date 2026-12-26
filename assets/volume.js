// Days of trading: how the data files keep them, the volume at each price, and the average of weekly closes. The page and scripts/ both use this file, so there is one way of counting.
//
// Two files hold days. data/days.js has SPY and QQQ for five years, to move through. data/weeks/*.charts.js has the last six months of each week's leaders and holdings, which stand still.
//
// A day, as data/days.js keeps it: [date, open, high, low, close, grade, ...]
//   grade "f" or "h": worked out from five-minute or hourly bars. Then the number of the first half dollar that was traded, and the volume in each half dollar from there up.
//   grade "d": no bars inside the day. Then the day's volume, which counts as spread evenly from its low to its high.
// Volumes are in units of 10,000 shares.
globalThis.Volume = (() => {
  const HALF = 0.5

  /** The fullest step, and the first and last step of the value area: it grows from the fullest one, two steps up or two steps down, whichever holds more, until 70% of the volume is inside. */
  const area = (v) => {
    const all = v.reduce((x, y) => x + y, 0), top = v.indexOf(Math.max(...v)), n = (i) => v[i] ?? 0; let a = top, z = top, s = v[top]; if (!all) return null
    while (s < 0.7 * all) { const up = n(z + 1) + n(z + 2), down = n(a - 1) + n(a - 2); if (z < v.length - 1 && (up >= down || !a)) { s += up; z = Math.min(v.length - 1, z + 2) } else { s += down; a = Math.max(0, a - 2) } }
    return [a, top, z]
  }
  /** {lo, step, v: volume in each step from lo up, all, va: [VAL, POC, VAH]}. lo: the number of the first step. POC is the middle of the fullest step. */
  const profile = (lo, step, v, [a, top, z] = area(v) ?? []) => { const p = (n) => Math.round((lo + n) * step * 1e4) / 1e4; return a === undefined ? null : { lo: p(0), step, v, all: v.reduce((x, y) => x + y, 0), va: [p(a), p(top + 0.5), p(z + 1)] } }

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
  const CANDLES = 130, BEFORE = 199
  /**
   * A stock's days in short: whole cents, each counted from the number before it.
   * c: closes before the candles. b: four numbers a candle, from the last close to the open, from the body up to the high, from the body down to the low, from the open to the close. no: the sessions it did not trade in, by their place in `sessions`.
   * rows: [[date, open, high, low, close], ...], in order, the last ones of the list `sessions`.
   */
  const pack = (rows, sessions) => {
    const n = (x) => Math.round(x * 100), c = [], b = [], have = new Set(rows.map((r) => r[0])), no = sessions.flatMap((d, i) => (d > rows[0][0] && !have.has(d) ? [i] : [])); let was = 0
    rows.forEach((r, i) => { const [o, h, l, k] = r.slice(1, 5).map(n); if (i < rows.length - CANDLES) c.push(k - was); else b.push(o - was, h - Math.max(o, k), Math.min(o, k) - l, k - o); was = k })
    return { c, b, ...(no.length ? { no } : {}) }
  }
  /** Back to rows. A day from before the candles has its close four times. */
  const unpack = ({ c, b, no = [] }, sessions) => {
    const skip = new Set(no); let was = 0
    return sessions.filter((_, i) => !skip.has(i)).slice(-(c.length + b.length / 4)).map((d, i) => {
      if (i < c.length) { was += c[i]; return [d, ...Array(4).fill(was / 100)] }
      const j = 4 * (i - c.length), o = was + b[j], k = o + b[j + 3]; was = k; return [d, o / 100, (Math.max(o, k) + b[j + 1]) / 100, (Math.min(o, k) - b[j + 2]) / 100, k / 100]
    })
  }

  return { HALF, CANDLES, BEFORE, area, profile, at, stepFor, weeks, weekOf, weekMean, pack, unpack }
})()
