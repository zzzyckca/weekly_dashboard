// Charts drawn as SVG at the width they are given, redrawn when that width changes. No library.
window.Charts = (() => {
  const C = {}, defs = new Map(), { esc, nil, $t } = App; let seq = 0
  const f1 = (x) => Math.round(x * 10) / 10

  // ---- plumbing: a placeholder first, the drawing once it is on the page
  /** draw(width, height) returns {svg, hover?(x, y) => {tip, mark?} | null}. view: for a chart that can be moved through, the stretch it shows: {id, a, b, n, from}, counted in points of its time axis, fractions while it moves. */
  C.put = (h, draw, label, view) => { const id = `ch${++seq}`; defs.set(id, { draw, h, view }); return `<div class="chart" id="${id}"${view ? ' data-move' : ''} style="height:${h}px" role="img" aria-label="${esc(label)}"></div>` }
  const paint = (el, again) => {
    const d = defs.get(el.id), W = Math.floor(el.clientWidth); if (!d || !W || (d.W === W && !again)) return
    d.W = W; const r = d.draw(W, d.h), svg = `<svg width="${W}" height="${d.h}" viewBox="0 0 ${W} ${d.h}">${r.svg}<g class="hov"></g></svg>`, was = d.view && el.querySelector('svg'); d.hover = r.hover; d.scale = r.scale
    if (was) was.outerHTML = svg; else { el.innerHTML = svg + (d.view ? '<div class="pad"></div>' : ''); if (d.view) el.onwheel = C.wheel } // the pad stays, so that a finger on it never loses what it touched
    const grips = r.grips ?? []; while (el.querySelectorAll('.grip').length < grips.length) el.insertAdjacentHTML('beforeend', '<i class="grip"></i>') // and so do the grips
    el.querySelectorAll('.grip').forEach((g, i) => { const q = grips[i]; g.hidden = !q; if (q) { g.dataset.k = q.k; g.style.cssText = `left:${f1(q.x)}px;top:${f1(q.y)}px;width:${f1(q.w)}px;height:${f1(q.h)}px` } })
  }
  C.redraw = (el) => paint(el, true)
  C.viewOf = (el) => defs.get(el.id)?.view
  /** {top, bottom, lo, hi}: the prices at the upper and lower edge of a daily chart, and where those are. */
  C.scaleOf = (el) => defs.get(el.id)?.scale
  /** The price at a height of a daily chart, no finer than a pixel is. */
  C.priceAt = ({ top, bottom, lo, hi }, y) => { const px = (hi - lo) / (bottom - top), k = 10 ** Math.floor(Math.log10(px)), step = Math.max(0.01, k * [1, 2, 5, 10].find((m) => k * m >= px * 0.999)); return Math.round((lo + (bottom - Math.max(top, Math.min(bottom, y))) * px) / step) * step }
  /** Every chart on the page that shows the same stretch. They move together. */
  C.twins = (view) => [...defs].filter(([, d]) => d.view === view).map(([id]) => document.getElementById(id)).filter(Boolean)
  const seen = new ResizeObserver((es) => { for (const e of es) paint(e.target) })
  C.mount = (root) => root.querySelectorAll('.chart').forEach((el) => { paint(el); seen.observe(el) })
  /** Forget drawings that left the page. */
  C.sweep = () => { for (const id of defs.keys()) if (!document.getElementById(id)) defs.delete(id) }
  C.hover = (el, e) => {
    const d = defs.get(el.id); if (!d?.hover) return null
    const b = el.getBoundingClientRect(), r = d.hover(e.clientX - b.left, e.clientY - b.top), g = el.querySelector('.hov'); if (g) g.innerHTML = r?.mark ?? ''
    return r?.tip ?? null
  }
  C.leave = (el) => { const g = el.querySelector('.hov'); if (g) g.innerHTML = '' }

  // ---- axes
  const ticks = (lo, hi, n) => {
    const raw = (hi - lo || 1) / n, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p, step = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p, out = []
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : +v.toFixed(10))
    return out
  }
  const dec = (t) => { const s = t.length > 1 ? Math.abs(t[1] - t[0]) : 1; return s >= 1 ? 0 : s >= 0.1 ? 1 : 2 }
  /** Month or year marks along a list of dates, as many as fit. */
  const dateTicks = (x, px, wide) => {
    const at = []; x.forEach((d, i) => { if (i && d.slice(0, 7) !== x[i - 1].slice(0, 7)) at.push([i, +d.slice(5, 7), d.slice(0, 4)]) })
    for (const step of [1, 2, 3, 6, 12, 24, 36]) {
      const q = at.filter((a) => (step <= 12 ? (a[1] - 1) % step === 0 : a[1] === 1 && +a[2] % (step / 12) === 0)); if (q.length > 1 && q.some((a, i) => i && px(a[0]) - px(q[i - 1][0]) < wide)) continue
      return q.map(([i, m, y]) => [i, m === 1 ? y : App.month(m)])
    }
    return []
  }
  const path = (v, px, py) => { let s = '', on = false; v.forEach((y, i) => { if (nil(y)) { on = false; return } s += `${on ? 'L' : 'M'}${f1(px(i))} ${f1(py(y))}`; on = true }); return s }
  /** Pushes labels apart so that none overlap; items: {y}, sorted copy with .ly added. */
  const spread = (items, gap, top, bottom) => {
    const q = [...items].sort((a, b) => a.y - b.y); q.forEach((o, i) => { o.ly = Math.max(o.y, i ? q[i - 1].ly + gap : top) })
    for (let i = q.length - 1; i >= 0; i--) q[i].ly = Math.min(q[i].ly, i === q.length - 1 ? bottom : q[i + 1].ly - gap)
    return q
  }
  const dot = (x, y, c, r = 4) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" style="fill:${c}" class="ring"/>`
  C.row = (c, n, v) => `<div class="tr">${c ? `<i style="background:${c}"></i>` : '<i></i>'}<span>${esc(n)}</span><b>${v}</b></div>`

  /**
   * One or more panels over a shared time axis.
   * panels: [{share, fmt, lo, hi, zero, ref: [{v, n}], s: [{n, v, c, w, bar, wash, end}]}]; share: part of the height.
   * view: for a chart that can be moved through. x and every v then hold all there is, and the points from a to b are drawn.
   */
  C.line = ({ x: X, panels: whole, h = 220, label, right = 52, left = 38, date = App.ymd, names, view }) => C.put(h, (W, H) => {
    const i0 = view ? Math.max(0, Math.floor(view.a)) : 0, i1 = view ? Math.min(X.length, Math.ceil(view.b)) : X.length, x = X.slice(i0, i1), panels = view ? whole.map((p) => ({ ...p, s: p.s.map((s) => ({ ...s, v: s.v.slice(i0, i1) })) })) : whole, off = view ? view.a - i0 : 0, len = view ? view.b - view.a : x.length
    const L = left, R = right, B = 20, T = panels.some((p) => p.name) ? 22 : 8, G = panels.some((p) => p.name) ? 34 : 16, n = x.length, tot = panels.reduce((a, p) => a + (p.share ?? 1), 0), room = H - T - B - G * (panels.length - 1)
    const px = (i) => L + (len > 1 ? ((i - off) * (W - L - R)) / (len - 1) : 0), xt = names ? x.map((d, i) => [i, d]).filter((_, i) => { const k = Math.ceil(n / Math.max(1, Math.floor((W - L - R) / 34))); return i % k === 0 }) : dateTicks(x, px, 40)
    let y0 = T, svg = ''; const P = [], clip = view && `cp${++seq}`; if (view) { view.left = L; view.right = W - R; svg += `<clipPath id="${clip}"><rect x="${L}" y="0" width="${W - L - R}" height="${H}"/></clipPath>` }
    for (const [i, d] of xt) if (px(i) > L - 1 && px(i) < W - R + 1) svg += `<text x="${f1(px(i))}" y="${H - 5}" class="ax" text-anchor="${px(i) > W - R - 6 ? 'end' : 'middle'}">${esc(d)}</text>`
    for (const p of panels) {
      const ph = (room * (p.share ?? 1)) / tot, all = p.s.flatMap((s) => s.v.filter((v) => !nil(v))), rf = (p.ref ?? []).map((r) => r.v); if (!all.length) { svg += `<text x="${L}" y="${y0 + ph / 2}" class="ax">${$t('沒有數據')}</text>`; y0 += ph + G; continue }
      let lo = p.lo ?? Math.min(...all, ...rf), hi = p.hi ?? Math.max(...all, ...rf); if (p.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0) }
      if (lo === hi) { lo -= 1; hi += 1 } const pad = (hi - lo) * 0.06; if (p.lo === undefined) lo -= p.zero && lo === 0 ? 0 : pad; if (p.hi === undefined) hi += pad
      const top = y0, py = (v) => top + ph - ((v - lo) / (hi - lo)) * ph, tk = ticks(lo, hi, ph > 120 ? 5 : 3), d = dec(tk), fmt = p.fmt ?? ((v) => App.num(v, d))
      for (const v of tk) svg += `<line x1="${L}" x2="${W - R}" y1="${f1(py(v))}" y2="${f1(py(v))}" class="${v === 0 && p.zero ? 'base' : 'grid'}"/><text x="${L - 6}" y="${f1(py(v)) + 4}" class="ax" text-anchor="end">${p.axis ? p.axis(v) : App.num(v, d)}</text>`
      for (const r of p.ref ?? []) svg += `<line x1="${L}" x2="${W - R}" y1="${f1(py(r.v))}" y2="${f1(py(r.v))}" class="ref"/><text x="${L + 4}" y="${f1(py(r.v)) - 4}" class="ax halo">${esc(r.n)}</text>`
      const ends = []; if (view) svg += `<g clip-path="url(#${clip})">`
      for (const s of p.s) {
        if (s.bar) { const bw = Math.max(1, Math.min(14, (W - L - R) / len - 1)); s.v.forEach((v, i) => { if (!nil(v) && v) svg += `<rect x="${f1(px(i) - bw / 2)}" width="${f1(bw)}" y="${f1(Math.min(py(v), py(0)))}" height="${f1(Math.max(0.5, Math.abs(py(v) - py(0))))}" style="fill:${s.sign ? (v > 0 ? 'var(--up)' : 'var(--down)') : s.c}"/>` }); continue }
        if (s.wash) { const a = s.v.findIndex((v) => !nil(v)); svg += `<path d="${path(s.v, px, py)}L${f1(px(n - 1))} ${f1(top + ph)}L${f1(px(a))} ${f1(top + ph)}Z" style="fill:${s.c};opacity:.1"/>` }
        svg += `<path d="${path(s.v, px, py)}" class="ln" style="stroke:${s.c};stroke-width:${s.w ?? 2}"/>`
        const k = s.v.findLastIndex((v, i) => !nil(v) && px(i) < W - R + 0.5); if (s.end !== false && k >= n - (view ? 4 : 3)) ends.push({ y: py(s.v[k]), x: px(k), t: fmt(s.v[k]), c: s.c })
      }
      if (view) svg += '</g>'
      for (const e of spread(ends, 14, top + 6, top + ph)) svg += `${dot(e.x, e.y, e.c)}<text x="${f1(W - R + 9)}" y="${f1(e.ly + 4)}" class="end">${e.t}</text>`
      if (p.name) svg += `<text x="0" y="${top - 9}" class="pn">${esc(p.name)}</text>`
      P.push({ p, py, fmt }); y0 += ph + G
    }
    return { svg, hover: (mx) => {
      const i = Math.max(0, Math.min(n - 1, Math.round(off + ((mx - L) * (len - 1)) / (W - L - R)))), at = Math.max(L, Math.min(W - R, px(i))); let mark = `<line x1="${f1(at)}" x2="${f1(at)}" y1="${T}" y2="${H - B}" class="cross"/>`, rows = ''
      for (const { p, py, fmt } of P) for (const s of p.s) if (!nil(s.v[i])) { rows += C.row(s.sign ? '' : s.c, s.n, fmt(s.v[i])); if (!s.bar) mark += dot(at, py(s.v[i]), s.c, 3.5) }
      return rows ? { tip: `<h6>${names ? esc(x[i]) : date(x[i])}</h6>${rows}`, mark } : null
    } }
  }, label, view)

  // ---- daily candles with averages, price levels and the volume at each price -----------------------------------------------------------

  const WEEK = new WeakMap(), weeksOf = (rows) => { let w = WEEK.get(rows); if (!w) WEEK.set(rows, (w = rows.map(Volume.weekOf))); return w }
  /** The days from i0 to i1 as candles, [first day, last day, open, high, low, close]: one for each day, or one for each week. */
  const candles = (rows, i0, i1, weekly) => {
    if (!weekly) return rows.slice(i0, i1).map((r, k) => [i0 + k, i0 + k, ...r.slice(1, 5)])
    const w = weeksOf(rows), out = []; while (i0 > 0 && w[i0 - 1] === w[i0]) i0--; while (i1 < rows.length && w[i1] === w[i1 - 1]) i1++
    for (let i = i0; i < i1; i++) { const r = rows[i], q = out.at(-1); if (q && w[q[0]] === w[i]) { q[1] = i; q[3] = Math.max(q[3], r[2]); q[4] = Math.min(q[4], r[3]); q[5] = r[4] } else out.push([i, i, ...r.slice(1, 5)]) }
    return out
  }
  /** Marks along the days on screen, as fine as there is room for: days, weeks, months, or only some of the months. */
  const dayTicks = (rows, i0, i1, px, gap) => {
    const w = weeksOf(rows), month = (i) => rows[i][0].slice(0, 7), name = (d) => (d.slice(5, 7) === '01' ? d.slice(0, 4) : App.month(+d.slice(5, 7)))
    for (const [test, text] of [[() => true, App.md], [(i) => w[i] !== w[i - 1], App.md], ...[1, 2, 3, 6, 12].map((s) => [(i) => month(i) !== month(i - 1) && (+month(i).slice(5) - 1) % s === 0, name])]) {
      const l = []; for (let i = Math.max(1, i0); i < i1; i++) if (test(i)) l.push([i, text(rows[i][0])])
      if (l.length > 1 && l.every((t, k) => !k || px(t[0]) - px(l[k - 1][0]) >= gap)) return l
    }
    return []
  }
  /** A price with no more decimals than it has: 778, 733.5, 726.75. */
  C.price = (p) => App.num(p, p % 1 ? (p * 2) % 1 ? 2 : 1 : 0)

  /**
   * rows: every day there is (the layout is in volume.js). view: the stretch on screen, see C.put.
   * lines: [{n, v: a value per day, c, week: what the tooltip says instead, for an average of weeks}]. levels: [{p, t, k}]. profile(): what Volume.at gives for the days that count, plus n, their name.
   * The profile stands beside the candles, or behind them where there is no room. side: room for the labels on the right. tags: whether the names of the levels are short enough for a phone.
   * event: something on a day to come, {n: how many sessions after the last one, t: its name}. It is marked in the free room, or named at its edge when it lies further ahead.
   * plan(): a trade plan, {buy, sl, t1, t2, tip}, or null. It stands to the right of the last day, in the share of the plot that view.room keeps free, and its prices can be dragged. view.hold: a scale that must not change meanwhile.
   */
  C.days = ({ rows, view, lines, levels, profile, H, label, side = 212, tags, plan, event }) => C.put(H, (W, H) => {
    const pl = plan?.(), { a, b, room = 0 } = view, upto = b + ((b - a) * room) / (1 - room), vp = profile(), slim = W < 620, top = Math.max(pl?.t2 ?? 0, ...rows.slice(Math.floor(a), Math.ceil(upto)).map((r) => r[2])), L = top < 1e3 ? 44 : top < 1e4 ? 50 : 68, T = 10, B = 20, end = W - (slim ? 82 : side), own = vp && !slim ? Math.round(Math.min(280, (end - L) * 0.18)) : 0, x1 = own ? end - own - 14 : end
    const x2 = x1 - (x1 - L) * room, each = (x2 - L) / (b - a), px = (i) => L + (i + 0.5 - a) * each, i0 = Math.max(0, Math.floor(a)), i1 = Math.min(rows.length, Math.ceil(upto)), weekly = each < 1.7, list = candles(rows, i0, i1, weekly), seen = rows.slice(Math.round(a), Math.max(Math.round(a) + 1, Math.round(upto))); view.left = L; view.right = x2
    const from = L + (rows.length - a) * each, live = pl && from < x1 - 4 // the plan starts after the last day; moved back in time, only its lines are left
    let lo = Math.min(...seen.map((r) => r[3])), hi = Math.max(...seen.map((r) => r[2])); const tall = hi - lo, ends = lines.map((s) => s.v[i1 - 1]).filter((v) => !nil(v) && v > lo - tall * 0.3 && v < hi + tall * 0.3) // where an average stands now belongs in the picture, unless it is far away
    const near = levels.filter((x) => x.p > Math.min(lo - tall * 0.18, ...ends) && x.p < Math.max(hi + tall * 0.18, ...ends)), reach = tall * 0.55, also = [...near.map((x) => x.p), ...ends, ...(live ? [Math.max(pl.sl, lo - reach), Math.min(pl.t2, hi + reach)] : [])] // a target far away must not flatten the candles; its tag then waits at the edge
    lo = Math.min(lo, ...also); hi = Math.max(hi, ...also); const pad = (hi - lo) * 0.03; lo -= pad; hi += pad; if (view.hold) ({ lo, hi } = view.hold)
    const py = (v) => T + (H - T - B) * (1 - (v - lo) / (hi - lo)), tk = ticks(lo, hi, H > 480 ? 10 : 6), dp = dec(tk), clip = `cp${++seq}`; let svg = ''
    for (const v of tk) svg += `<line x1="${L}" x2="${end}" y1="${f1(py(v))}" y2="${f1(py(v))}" class="grid"/><text x="${L - 6}" y="${f1(py(v)) + 4}" class="ax" text-anchor="end">${App.num(v, dp)}</text>`
    for (const [i, t] of dayTicks(rows, i0, i1, px, 46)) if (px(i) > L + 8 && px(i) < x1) svg += `<text x="${f1(px(i))}" y="${H - 5}" class="ax" text-anchor="middle">${t}</text>`
    svg += `<clipPath id="${clip}"><rect x="${L}" y="${T}" width="${x1 - L}" height="${H - T - B}"/></clipPath><clipPath id="${clip}v"><rect x="${L}" y="${T}" width="${end - L}" height="${H - T - B}"/></clipPath>`
    // volume at price: one bar per step, its foot on the right edge; the value area stronger, the fullest step strongest
    const [val, poc, vah] = vp?.va ?? [], most = vp && Math.max(...vp.v), long = own || (x1 - L) * 0.4, row = (p) => Math.floor((p - vp.lo) / vp.step + 1e-6), kind = (i) => (i === row(poc) ? 'poc' : i >= row(val) && i < row(vah) ? 'in' : 'out')
    if (vp) {
      const edge = (i) => Math.round(py(vp.lo + i * vp.step)), gap = py(0) - py(vp.step) > 4 ? 1 : 0, bars = { out: '', in: '', poc: '' }; vp.v.forEach((v, i) => { const w = (long * v) / most, y = edge(i + 1); if (w >= 0.5) bars[kind(i)] += `M${end} ${y}h${f1(-w)}V${Math.max(y + 1, edge(i) - gap)}H${end}z` }) // whole pixels, so that no hairline shows between two steps
      svg += `<g class="vp${own ? '' : ' under'}" clip-path="url(#${clip}v)">${Object.entries(bars).map(([k, q]) => `<path d="${q}" class="${k}"/>`).join('')}</g>`
    }
    // the plan: what there is to win and to lose, in the empty stretch after the last day
    if (live) { const X = f1(from + 2), w = f1(x1 - from - 2), box = (p, q, k) => `<rect x="${X}" y="${f1(py(p))}" width="${w}" height="${f1(Math.max(0, py(q) - py(p)))}" class="${k}"/>`; svg += `<g class="pl" clip-path="url(#${clip})">${box(pl.t2, pl.buy, 'win')}${box(pl.t1, pl.buy, 'win')}${box(pl.buy, pl.sl, 'lose')}</g>` }
    svg += `<g clip-path="url(#${clip})">${list.map(([p, q, o, h, l, c]) => { const up = c >= o, y = py(Math.max(o, c)), z = py(Math.min(o, c)), m = px((p + q) / 2), X = f1(m), w = Math.max(1.5, Math.min(14, (q - p + 1) * each * 0.62)); return `<g class="${up ? 'cu' : 'cd'}"><line x1="${X}" x2="${X}" y1="${f1(py(h))}" y2="${f1(py(l))}"/><rect x="${f1(m - w / 2)}" width="${f1(w)}" y="${f1(y)}" height="${f1(Math.max(1, z - y))}"/></g>` }).join('')}
      ${lines.map((s) => { let q = '', on = false; for (let i = Math.max(0, i0 - 1); i < Math.min(rows.length, i1 + 1); i++) { if (nil(s.v[i])) { on = false; continue } q += `${on ? 'L' : 'M'}${f1(px(i))} ${f1(py(s.v[i]))}`; on = true } return `<path d="${q}" class="ln" style="stroke:${s.c};stroke-width:${slim ? 2 : 2.5}"/>` }).join('')}</g>`
    if (event && room && from < x1 - 4) { const X = px(rows.length - 1 + event.n), far = X > x1 - 6; svg += far ? `<text x="${f1(x1)}" y="${H - 5}" class="ax ev" text-anchor="end">${event.t} ›</text>` : `<line x1="${f1(X)}" x2="${f1(X)}" y1="${T}" y2="${H - B}" class="ev"/><text x="${f1(Math.max(from + 26, Math.min(x1 - 26, X)))}" y="${H - 5}" class="ax ev" text-anchor="middle">${event.t}</text>` }
    const inside = (x) => x.p >= lo && x.p <= hi, marks = vp ? [{ p: vah, t: 'VAH', k: 'va' }, { p: poc, t: 'POC', k: 'va' }, { p: val, t: 'VAL', k: 'va' }].filter(inside) : [], mine = pl ? [['t2', 'TP2'], ['t1', 'TP1'], ['buy', $t('買入')], ['sl', 'SL']].map(([k, t]) => ({ p: pl[k], t, k, own: true, off: pl[k] > hi ? '↑ ' : pl[k] < lo ? '↓ ' : '' })).filter((x) => live || !x.off) : [], grips = []
    for (const e of spread([...near, ...marks, ...mine].map((x) => ({ y: Math.max(T, Math.min(H - B, py(x.p))), x })), pl ? 20 : 17, T + 4, H - B)) {
      const { p, t, k } = e.x, va = k === 'va', tone = va ? 'var(--accent)' : k === 'stop' ? 'var(--down)' : k === 'add' ? 'var(--up)' : 'var(--ink3)'
      if (e.x.own) {
        const X = end + 6, w = Math.min(W - X, 134), y = f1(e.y), far = e.x.off; if (live && !far) grips.push({ k, x: from, y: e.y - 7, w: x1 - from, h: 14 }); grips.push({ k, x: X, y: e.ly - 10, w, h: 20 })
        svg += `<g class="tk ${k}">${far ? '' : `<line x1="${L}" x2="${end}" y1="${y}" y2="${y}" class="far"/>${live ? `<line x1="${f1(from + 2)}" x2="${f1(x1)}" y1="${y}" y2="${y}"/>` : ''}`}<path d="M${end} ${y}L${X} ${f1(e.ly)}" class="lead"/><rect x="${X}" y="${f1(e.ly - 9)}" width="${w}" height="18" rx="3"/><text x="${X + 5}" y="${f1(e.ly + 4)}"><tspan class="b">${far}${slim ? App.num(p, p >= 1e3 || (far && p >= 100) ? 0 : p >= 100 ? 1 : 2) : App.num(p, p >= 1e4 ? 0 : 2)}</tspan><tspan dx="${slim ? 4 : 6}">${t}</tspan></text>${slim || k === 'buy' ? '' : `<text x="${X + w - 5}" y="${f1(e.ly + 4)}" text-anchor="end">${App.pc(100 * (p / pl.buy - 1), 1)}</text>`}</g>`; continue
      }
      svg += `<line x1="${L}" x2="${end}" y1="${f1(e.y)}" y2="${f1(e.y)}" class="lv${va ? ' va' : ''}" style="stroke:${tone}"/><path d="M${end} ${f1(e.y)}L${end + 10} ${f1(e.ly)}" class="lead"/><text x="${end + 14}" y="${f1(e.ly + 4)}" class="lvt${va ? ' va' : ''}"><tspan class="b">${va ? C.price(p) : App.num(p, p % 1 && p < 1e3 ? (p < 20 ? 2 : 1) : 0)}</tspan>${slim && !va && !tags ? '' : `<tspan dx="${slim ? 4 : 7}">${esc(t)}</tspan>`}</text>`
    }
    return { svg, grips, scale: { top: T, bottom: H - B, lo, hi }, hover: (mx, my) => {
      const at = my > T && my < H - B ? lo + (1 - (my - T) / (H - T - B)) * (hi - lo) : null, across = nil(at) ? '' : `<line x1="${L}" x2="${end}" y1="${f1(my)}" y2="${f1(my)}" class="cross"/><rect x="0" y="${f1(my - 9)}" width="${L - 3}" height="18" rx="3" class="tag"/><text x="${L - 6}" y="${f1(my + 4)}" class="tagt" text-anchor="end">${App.num(at, top < 20 ? 2 : 1)}</text>`
      if (vp && mx > x1 + 6) {
        const i = nil(at) ? -1 : row(at); if (!vp.v[i]) return { mark: across, tip: null }; const p = vp.lo + i * vp.step
        return { mark: across, tip: `<h6>${$t('{0} 至 {1}', C.price(p), C.price(p + vp.step))}</h6><p>${$t('占{0}成交 {1}%', vp.n, App.num((100 * vp.v[i]) / vp.all, 1))}</p><p>${{ poc: $t('POC，成交最多的價位'), in: $t('價值區內'), out: $t('價值區外') }[kind(i)]}</p>` }
      }
      if (live && mx > from) return { mark: across, tip: pl.tip }
      const d = Math.max(i0, Math.min(i1 - 1, Math.floor(a + (mx - L) / each))), q = list.find((c) => c[0] <= d && d <= c[1]); if (!q) return null
      const [p, z, , h, l, c] = q, was = rows[p - 1]?.[4], X = f1(px((p + z) / 2)), r = (n, v) => C.row('', n, v)
      return { mark: `<line x1="${X}" x2="${X}" y1="${T}" y2="${H - B}" class="cross"/>${across}`, tip: `<h6>${App.ymd(rows[z][0])}${weekly ? ` ${$t('當週')}` : $t('（{0}）', App.weekday(rows[z][0]))}</h6>${r($t('收'), `${App.num(c)} ${was ? App.chg(100 * (c / was - 1)) : ''}`)}${r($t('高'), App.num(h))}${r($t('低'), App.num(l))}${lines.filter((s) => !nil((s.week ?? s.v)[z])).map((s) => C.row(s.c, s.n, App.num((s.week ?? s.v)[z]))).join('')}` }
    } }
  }, label, view)
  /** Moves what a chart shows: `by` pixels to the side, and `zoom` times as many days around the point x. Says whether anything changed. A map has a way of its own, with `up` pixels down and the point y as well. */
  C.move = (el, how) => {
    const v = defs.get(el.id)?.view; if (!v) return false; if (v.move) return v.move(how); const { by = 0, zoom = 1, x = 0 } = how
    const wide = v.right - v.left, len = v.b - v.a, to = Math.min(v.n - v.from, Math.max(10, len * zoom)), f = Math.max(0, Math.min(1, (x - v.left) / wide)), a = Math.max(v.from, Math.min(v.n - to, v.a + f * (len - to) - (by * len) / wide)); if (Math.abs(a - v.a) + Math.abs(to - len) < 1e-6) return false
    Object.assign(v, { a, b: a + to, free: true, len: to, back: v.n - a - to }); return true
  }

  /** What a map shows: k times enlarged, from the shares u of its width (from the left) and w of its height (from the bottom) on. */
  C.window = (id) => {
    const v = { id, home: () => Object.assign(v, { k: 1, u: 0, w: 0, free: false }), move: ({ by = 0, up = 0, zoom = 1, x = 0, y = 0 }) => {
      const k = Math.max(1, Math.min(12, v.k / zoom)), wide = v.right - v.left, tall = v.bottom - v.top, fit = (q) => Math.max(0, Math.min(1 - 1 / k, q)), d = 1 / v.k - 1 / k
      const u = fit(v.u + ((x - v.left) / wide) * d - by / wide / k), w = fit(v.w + ((v.bottom - y) / tall) * d + up / tall / k); if (Math.abs(k - v.k) + Math.abs(u - v.u) + Math.abs(w - v.w) < 1e-9) return false
      Object.assign(v, { k, u, w, free: true }); return true
    } }; return v.home()
  }
  /** Rotation map. pts: [{s, n, p: [[ratio, momentum], ...]}], oldest first, a point for each week, or for each day when `daily`. Picked ones show their whole trail, the others the last `tail` points. view: see C.window. */
  C.rrg = ({ pts: given, dates, h = 460, label, pick, tail = 5, view, daily }) => C.put(h, (W, H) => {
    const L = 40, R = 14, T = 12, B = 30, on = pick?.length ? new Set(pick) : null, pts = given.map((p) => (on?.has(p.s) ? p : { ...p, p: p.p.slice(-tail) })), few = pts.length <= 14, all = pts.flatMap((p) => (few || on?.has(p.s) ? p.p : [p.p.at(-1)])), ex = Math.max(1, ...all.map((v) => Math.abs(v[0] - 100))) * 1.12, ey = Math.max(0.6, ...all.map((v) => Math.abs(v[1] - 100))) * 1.16
    Object.assign(view, { left: L, right: W - R, top: T, bottom: H - B }); const { k: big, u, w: base } = view, x0 = 100 - ex + 2 * ex * u, y0 = 100 - ey + 2 * ey * base, clip = `cp${++seq}`, inside = (x, y) => x >= L && x <= W - R && y >= T && y <= H - B
    const px = (v) => L + ((v - x0) / (2 * ex)) * big * (W - L - R), py = (v) => H - B - ((v - y0) / (2 * ey)) * big * (H - T - B), cx = Math.max(L, Math.min(W - R, px(100))), cy = Math.max(T, Math.min(H - B, py(100))), Q = [['lead', cx, T, W - R - cx, cy - T, W - R - 8, T + 18, 'end'], ['imp', L, T, cx - L, cy - T, L + 8, T + 18, 'start'], ['lag', L, cy, cx - L, H - B - cy, L + 8, H - B - 9, 'start'], ['weak', cx, cy, W - R - cx, H - B - cy, W - R - 8, H - B - 9, 'end']]
    let svg = Q.filter((q) => q[3] > 0 && q[4] > 0).map(([k, x, y, w, hh, tx, ty, a]) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(hh)}" class="q ${k}"/>${w > 70 && hh > 26 ? `<text x="${f1(tx)}" y="${f1(ty)}" text-anchor="${a}" class="qn ${k}">${App.zh.quad[k]}</text>` : ''}`).join('')
    for (const v of ticks(x0, x0 + (2 * ex) / big, 6)) svg += `<text x="${f1(px(v))}" y="${H - B + 14}" class="ax" text-anchor="middle">${v}</text>`
    for (const v of ticks(y0, y0 + (2 * ey) / big, 6)) svg += `<text x="${L - 6}" y="${f1(py(v)) + 4}" class="ax" text-anchor="end">${v}</text>`
    svg += `<line x1="${f1(cx)}" x2="${f1(cx)}" y1="${T}" y2="${H - B}" class="base"/><line x1="${L}" x2="${W - R}" y1="${f1(cy)}" y2="${f1(cy)}" class="base"/><clipPath id="${clip}"><rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}"/></clipPath><text x="${W - R}" y="${H - 3}" text-anchor="end" class="ax">${$t('相對強度（右邊比大盤強）')}</text><text x="${L}" y="${H - 3}" class="ax">${$t('直軸：強度的變化速度')}</text>`
    const quad = ([x, y]) => (x >= 100 ? (y >= 100 ? 'lead' : 'weak') : y >= 100 ? 'imp' : 'lag'), taken = [], ends = pts.map((p) => ({ p, x: px(p.p.at(-1)[0]), y: py(p.p.at(-1)[1]), k: quad(p.p.at(-1)) })), hit = (a) => taken.some((b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3])
    for (const e of ends) taken.push([e.x - 6, e.y - 6, e.x + 6, e.y + 6])
    const trail = (e, cls) => `<path d="${e.p.p.map((v, i) => `${i ? 'L' : 'M'}${f1(px(v[0]))} ${f1(py(v[1]))}`).join('')}" class="tail ${e.k} ${cls}"/>${e.p.p.slice(0, -1).map((v) => `<circle cx="${f1(px(v[0]))}" cy="${f1(py(v[1]))}" r="2" class="td ${e.k} ${cls}"/>`).join('')}`
    svg += `<g clip-path="url(#${clip})">`; for (const e of ends) if (few || on?.has(e.p.s)) svg += trail(e, on && !on.has(e.p.s) ? 'dim' : '')
    svg += '</g>'; for (const e of ends) {
      if (!inside(e.x, e.y)) continue
      const dim = on && !on.has(e.p.s), w = [...e.p.n].reduce((a, ch) => a + (/[\x00-\xff]/.test(ch) ? 7 : 13), 0), spots = [[e.x + 9, e.y - 7, 'start'], [e.x - 9 - w, e.y - 7, 'start'], [e.x - w / 2, e.y - 22, 'start'], [e.x - w / 2, e.y + 8, 'start'], [e.x + 9, e.y + 5, 'start'], [e.x + 9, e.y - 20, 'start'], [e.x - 9 - w, e.y + 5, 'start'], [e.x - 9 - w, e.y - 20, 'start']]
      svg += `<circle cx="${f1(e.x)}" cy="${f1(e.y)}" r="5" class="ed ${e.k} ${dim ? 'dim' : ''}"/>`; if (dim) continue
      const s = spots.find(([x, y]) => x > L && x + w < W - R && y > T && y + 14 < H - B && !hit([x, y, x + w, y + 14])); if (!s) continue
      taken.push([s[0], s[1], s[0] + w, s[1] + 14]); svg += `<text x="${f1(s[0])}" y="${f1(s[1] + 11)}" class="rl halo">${esc(e.p.n)}</text>`
    }
    return { svg, hover: (mx, my) => {
      let b = null, bd = 22 ** 2; for (const e of ends) { if (!inside(e.x, e.y)) continue; const q = (e.x - mx) ** 2 + (e.y - my) ** 2; if (q < bd) { bd = q; b = e } } if (!b) return null
      const v = b.p.p.at(-1), u = b.p.p.at(-2); return { mark: `<svg x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" viewBox="${L} ${T} ${W - L - R} ${H - T - B}">${trail(b, 'on')}</svg><circle cx="${f1(b.x)}" cy="${f1(b.y)}" r="6.5" class="ed ${b.k} on"/>`, tip: `<h6>${$t('{0}（{1}）', esc(b.p.n), esc(b.p.s))}</h6>${C.row('', $t('目前'), App.zh.quad[b.k])}${u ? C.row('', daily ? $t('前一天') : $t('上週'), App.zh.quad[quad(u)]) : ''}${C.row('', $t('相對強度'), App.num(v[0], 1))}${C.row('', $t('變化速度'), App.num(v[1], 1))}<p>${daily ? $t('尾巴由 {0} 開始，共 {1} 天', App.md(dates[dates.length - b.p.p.length]), b.p.p.length) : $t('尾巴由 {0} 開始，共 {1} 週', App.md(dates[dates.length - b.p.p.length]), b.p.p.length)}</p>` }
    } }
  }, label, view)

  /** A small line without axes, for tables. */
  C.spark = (v, { w = 96, h = 26, c = 'var(--ink3)' } = {}) => {
    const q = v.filter((x) => !nil(x)); if (q.length < 3) return ''
    const lo = Math.min(...q), hi = Math.max(...q), px = (i) => 2 + (i * (w - 7)) / (v.length - 1), py = (y) => 4 + (h - 8) * (1 - (y - lo) / (hi - lo || 1)), k = v.findLastIndex((x) => !nil(x))
    return `<svg class="spark" width="${w}" height="${h}" aria-hidden="true"><path d="${path(v, px, py)}" class="ln" style="stroke:${c};stroke-width:1.5"/><circle cx="${f1(px(k))}" cy="${f1(py(v[k]))}" r="2.6" style="fill:var(--accent)"/></svg>`
  }
  /** Parts of a whole. parts: [{n, v, c, was: last week's, more: a longer note}] */
  C.stack = (parts) => `<div class="stack">${parts.map((p) => `<div style="flex:${p.v} 0 0;background:${p.c}" data-tip="${esc($t('{0}：{1}%{2}。{3}', p.n, p.v, nil(p.was) ? '' : $t('，上週 {0}%', p.was), p.more ?? ''))}">${p.v >= 9 ? `${p.v}%` : ''}</div>`).join('')}</div>`
  C.ema = (v, n) => { const a = 2 / (n + 1); let y = null; return v.map((x) => (nil(x) ? y : (y = y === null ? x : a * x + (1 - a) * y))) }
  C.sma = (v, n) => v.map((_, i) => { if (i < n - 1) return null; let s = 0; for (let k = i - n + 1; k <= i; k++) { if (nil(v[k])) return null; s += v[k] } return s / n })
  return C
})()
