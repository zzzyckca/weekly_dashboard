// Volume at price: where the trading of a stretch of days was done. The page and scripts/ both use this file, so there is one way of counting.
//
// A day, as data/days.js keeps it: [date, open, high, low, close, grade, ...]
//   grade "f" or "h": worked out from five-minute or hourly bars. Then the number of the first half dollar that was traded, and the volume in each half dollar from there up.
//   grade "d": no bars inside the day. Then the day's volume, which counts as spread evenly from its low to its high.
// Volumes are in units of 10,000 shares.
globalThis.Volume = (() => {
  const HALF = 0.5

  /**
   * {lo, step, v: volume in each step from lo up, all, va: [VAL, POC, VAH]} for a list of days.
   * POC is the middle of the fullest step. From there the value area grows, two steps up or two steps down, whichever holds more, until 70% of the volume is inside.
   */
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
    const all = v.reduce((x, y) => x + y, 0), top = v.indexOf(Math.max(...v)), n = (i) => v[i] ?? 0; let a = top, z = top, s = v[top]; if (!all) return null
    while (s < 0.7 * all) { const up = n(z + 1) + n(z + 2), down = n(a - 1) + n(a - 2); if (z < v.length - 1 && (up >= down || !a)) { s += up; z = Math.min(v.length - 1, z + 2) } else { s += down; a = Math.max(0, a - 2) } }
    return { lo: lo * step, step, v, all, va: [(lo + a) * step, (lo + top + 0.5) * step, (lo + z + 1) * step] }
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

  return { HALF, at, stepFor, weeks }
})()
