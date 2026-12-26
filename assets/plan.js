// A trade plan from daily prices: buy a pullback to a rising average, or where the averages sit close together; never a breakout. The page shows it in the close-up, where the reader can change every price, and scripts/ uses the same rules for the list of leaders.
// Days are rows as everywhere else: [date, open, high, low, close, volume].
//
// The rules follow Martin Luk (US Investing Championship 2025), as he and others have written them down: strong stocks with the 9-day EMA over the 21-day over the 50-day, bought when they come back to one of those and turn up again, a stop at the low of that day and never further than half a day's range or 5%, part sold at three to five times the risk, the rest on a close under the 9-day EMA. Here they use the averages on the chart, of 10, 20 and 50 days; which ones makes next to no difference.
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
  /** In short, as the list of leaders keeps it: [gap, off, in order, close together]; null for a stock that hardly moves. */
  const short = (p) => (p.quiet ? null : [cent(p.gap), p.off === null ? null : cent(p.off), +p.order, +p.tight])
  /** The two kinds that are worth a look now. tight: the averages are close together, with the price right at them. back: they are in order, and the price has come back to one. */
  const ready = { tight: (a) => !!a?.[3] && a[1] <= TIGHT, back: (a) => !!a?.[2] && a[1] !== null && a[1] <= BACK }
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

  return { LINES, TIGHT, BACK, STOP, GAIN, cent, place, look, short, ready, rule, make, wrong }
})()
