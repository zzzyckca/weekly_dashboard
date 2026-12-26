// A trade plan from daily prices: buy a pullback to a rising average, or where the averages sit close together; never a breakout. The page shows it in the close-up, where the reader can change every price, and scripts/ uses the same rules for the list of leaders.
// Days are rows as everywhere else: [date, open, high, low, close, volume].
//
// Strong stocks are bought when they come back to one of the averages on the chart and turn up again, with a stop at the low of that day and never further than half a day's range or 5%. Part is sold at three and at five times the risk, the rest on a close under the 10-day average. AGENT.md says where the rules come from.
// Daily prices cannot show the turn within the day. Followed blindly from 2016 to 2026 on 1,932 US stocks, the rules came out about even, and better the closer the averages were together. They settle what a mistake costs; they do not pick winners.
globalThis.Plan = (() => {
  /** TIGHT: the averages count as close together within this many day's ranges. BACK: and the price as back at one within this many. STOP: the furthest a stop may be, in day's ranges and as a share of the price. GAIN: where to sell, as multiples of the risk. QUIET: a day's range under this has nothing to measure by; most such stocks are being taken over at a fixed price. */
  const LINES = [10, 20, 50], TIGHT = 1, BACK = 0.5, STOP = [0.5, 0.05], GAIN = [3, 5], QUIET = 0.0075, cent = (p) => Math.round(p * 100) / 100

  /**
   * Where a price stands among its averages. c: the close, m: the averages of 10, 20 and 50 days, in whole cents like the prices on the page, range: the mean day's range over 20 days, as a share of the price.
   * gap: how far the averages are apart, and off: how far the price is above the nearest one under it (null when all are above), both in day's ranges.
   */
  const place = (c, m, range) => {
    const low = Math.min(...m), high = Math.max(...m), under = m.filter((v) => v <= c), near = under.length ? Math.max(...under) : null, gap = (high - low) / c / range, off = near === null ? null : (c - near) / c / range
    return { c, m, range, low, high, near, gap, off, order: m[0] > m[1] && m[1] > m[2], quiet: range < QUIET, tight: gap <= TIGHT && c >= low, back: off !== null && off <= BACK }
  }
  /** The same from a symbol's days, or null before there are 50 of them. */
  const look = (rows) => {
    if (rows.length < LINES[2]) return null
    const mean = (k) => cent(rows.slice(-k).reduce((a, r) => a + r[4], 0) / k); return place(rows.at(-1)[4], LINES.map(mean), rows.slice(-20).reduce((a, r) => a + r[2] / r[3] - 1, 0) / 20)
  }
  /** In short, as the list of leaders keeps it: [gap, off, in order, close together, whether the day was one to buy on]; null for a stock that hardly moves. */
  const short = (rows) => { const p = look(rows); return !p || p.quiet ? null : [cent(p.gap), p.off === null ? null : cent(p.off), +p.order, +p.tight, +!!turn(rows)] }
  /** The kinds that are worth a look now. turn: the day itself was one to buy on. tight: the averages are close together, with the price right at them. back: they are in order, and the price has come back to one. */
  const ready = { turn: (a) => !!a?.[4], tight: (a) => !!a?.[3] && a[1] <= TIGHT, back: (a) => !!a?.[2] && a[1] !== null && a[1] <= BACK }
  /**
   * What the rules make of it: {kind, line, buy, sl}, or null when there is nothing to buy: under the 50-day average, or when it hardly moves.
   * 'tight': the averages are close together. Bought at the highest of them, or right away inside; it failed once it is under all three. 'back': bought at the nearest average below the price, or at the one asked for (10, 20 or 50).
   */
  const rule = (p, line) => {
    if (p.quiet) return null
    const tight = p.tight, buy = line ? p.m[LINES.indexOf(line)] : tight ? Math.min(p.c, p.high) : p.near; if (!(tight || p.c > p.m[2]) || !(buy <= p.c)) return null
    const half = Math.min(STOP[0] * p.range, STOP[1]), under = 1 - (p.low * (1 - 0.1 * p.range)) / buy, on = LINES[p.m.indexOf(buy)] ?? null
    return { kind: tight ? 'tight' : 'back', line: on, buy, sl: cent(buy * (1 - (tight ? Math.min(STOP[1], Math.max(half, under)) : half))) }
  }
  /** A whole plan from the prices that are given, the targets by rule. r: the risk, from the entry to the stop. */
  const make = ({ buy, sl, t1, t2 }) => { const r = buy - sl; t1 ??= cent(buy + GAIN[0] * r); t2 ??= cent(Math.max(buy + GAIN[1] * r, t1 + r)); return { buy, sl, t1, t2, r } }
  /** The first price that is not where it belongs, by name, or null. */
  const wrong = ({ buy, sl, t1, t2 }) => (!(buy > 0) ? 'buy' : !(sl > 0 && sl < buy) ? 'sl' : !(t1 > buy) ? 't1' : !(t2 > t1) ? 't2' : null)

  /** Whether a day is the one to buy on, for a plan made before it: down to the price and back over it at the close, in the upper half of the day, with the low, which becomes the stop, no further away than the plan allows. */
  const met = (e, [, , h, l, c]) => l <= e.buy && c > e.buy && (c - l) / (h - l || 1) >= 0.5 && c - l <= e.buy - e.sl + 1e-9 && c - l > 0.003 * c
  /** The buy point of the last day, by the plan of the day before: {kind: 'turn', line, was: the kind of that plan, buy: the close, sl: the day's low}, or null. */
  const turn = (rows, line) => { const k = rows.length > LINES[2] && look(rows.slice(0, -1)), e = k && rule(k, line), day = rows.at(-1); return e && met(e, day) ? { kind: 'turn', line: e.line, was: e.kind, buy: cent(day[4]), sl: cent(day[3]) } : null }
  /**
   * What became of a stock bought at the close of day `at`, with the stop at that day's low: {i, px, sl: bought when, at what price and with which stop, out: the day it was sold for good, or null while part of it is still held, k: how many of the targets it reached, r: what it made, in multiples of the risk; an open one at the last close}.
   * A third is sold at each target, and at the first one the stop goes up to the entry; the rest goes on a close under the 10-day average. cost: of buying and selling, as a share of the price.
   */
  const follow = (rows, at, cost = 0.001) => {
    const px = rows[at][4], sl = rows[at][3], risk = px - sl, net = (p) => (p * (1 - cost / 2) - px * (1 + cost / 2)) / risk, goal = GAIN.map((g) => px + g * risk); let stop = sl, got = 0, share = 1, k = 0, sum = 0
    const done = (p, out) => ({ i: at, px, sl, out, k, r: got + share * net(p) })
    for (let q = at + 1; q < rows.length; q++) {
      const [, o, h, l, c] = rows[q]; if (l <= stop) return done(Math.min(o, stop), q)
      while (k < 2 && h >= goal[k]) { got += net(Math.max(o, goal[k])) / 3; share -= 1 / 3; k++; stop = Math.max(stop, px) }
      sum = 0; for (let z = Math.max(0, q - 9); z <= q; z++) sum += rows[z][4]; if (c < sum / Math.min(10, q + 1)) return done(c, q)
    }
    return done(rows.at(-1)[4], null)
  }
  /** The same for a plan made on day i: null when no day of the next five was one to buy on. */
  const trade = (rows, i, e, cost) => { for (let q = i + 1; q <= Math.min(i + 5, rows.length - 1); q++) if (met(e, rows[q])) return follow(rows, q, cost); return null }

  return { LINES, TIGHT, BACK, STOP, GAIN, cent, place, look, short, ready, rule, make, wrong, met, turn, follow, trade }
})()
