// Conditions a report sets in numbers, such as {m: "SPY", op: ">", v: 750}, and what the scan says about them.
export const OPS = { '>': (a, b) => a > b, '>=': (a, b) => a >= b, '<': (a, b) => a < b, '<=': (a, b) => a <= b }
/** Daily closes of the week for a metric, or its one weekly reading. null when the scan does not have it. */
export const readings = (scan, m) => {
  const t = scan.tick?.[m]; if (t) return { now: t.c, all: t.dc.filter((x) => x !== null) }
  const day = { VIX: 'vix', '10Y': 'y10', '2Y': 'y2', HY: 'hy' }[m], r = scan.read?.[m]; if (!r) return null
  const all = (day && scan.wk?.[day]?.filter((x) => x !== null)) || []; return { now: r[0], all: all.length ? all : [r[0]] }
}
/** {now, met, ever}: met on the last close; ever on any close of the week. */
export const judge = (scan, c) => { const r = c?.m && OPS[c.op] && Number.isFinite(c.v) ? readings(scan, c.m) : null; return r ? { now: r.now, met: OPS[c.op](r.now, c.v), ever: r.all.some((x) => OPS[c.op](x, c.v)) } : null }
