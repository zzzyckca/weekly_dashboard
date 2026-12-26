// One function per page. x = {w, e, S: scan, R: report, carry: the week R was written in when the newest week has none yet, PR, PS: last week's, pw, toc, L: long series, li: this week's place in it}
// Built again whenever the language changes, so labels may be worked out up here. $t: a text of the page, $n: a name that comes from the data.
App.pages = () => {
  const { esc, txt, points, prose, num, sg, pc, chg, md, ymd, zh, sec, seg, chip, note, none, block, table, heat, judge, nil, plain, $t, $n } = App, C = Charts, T = App.tabs
  const D10 = 'var(--ma10)', D50 = 'var(--ma50)', D200 = 'var(--ma200)', W30 = 'var(--wk30)' // the averages of a price: 10 days, 50 days, 200 days, 30 weeks
  const S1 = 'var(--s1)', S2 = 'var(--s2)', S3 = 'var(--s3)', GREY = 'var(--ink3)'
  const EXPO = ['防禦', '低於常態', '略低於常態', '常態', '高於常態']
  const NOREPORT = $t('這一週還沒有文字分析。在 Claude Code 執行 /weekly-update 就會補上。')
  /** The last n weekly values up to the week on screen. */
  const past = (x, k, n) => (x.L?.v[k] && x.li >= 0 ? x.L.v[k].slice(Math.max(0, x.li + 1 - n), x.li + 1) : [])
  const weeksOf = (x, n) => x.L.w.slice(Math.max(0, x.li + 1 - n), x.li + 1)
  const dayEnd = (x) => x.L.d.d.findLastIndex((d) => d <= x.S.asof)
  const srcs = (l) => (l?.length ? `<p class="src">${$t('來源：{0}', l.map(([t, u]) => `<a href="${esc(/^https?:/.test(u) ? u : '#')}" target="_blank" rel="noopener">${esc(t)}</a>`).join($t('、')))}</p>` : '')
  /** Lets a headline break after punctuation only. */
  const phrases = (t) => App.lang === 'en' ? txt(t) : App.tidy(t).split(/(?<=[，：；。、,;:])/).map((q) => `<span class="ph">${esc(q)}</span>`).join('')
  const paras = (list) => `<div class="cols3">${list.map((q) => `<div><h3>${txt(q.bold.replace(/[:：]\s*$/, ''))}</h3>${prose(q.text)}</div>`).join('')}</div>`

  // ---- the ten checks -----------------------------------------------------------------------------------
  const CHECK = {
    trend: [$t('SPY 高於 50 日線，50 日線高於 200 日線'), (c) => $t('{0}／{1}／{2}', num(c.x), num(c.y), num(c.z))],
    indices: [$t('SPY、QQQ、IWM、RSP 至少三個高於 50 日線'), (c) => $t('{0} 個高於{1}', c.x, c.who?.length ? $t('，{0} 仍低於', c.who.join($t('、'))) : '')],
    breadth: [$t('過半成分股高於 50 日線'), (c) => `${num(c.x, 1)}%`],
    breadthUp: [$t('這個比例高於四週前'), (c) => $t('{0}% 對 {1}%', num(c.x, 1), num(c.y, 1))],
    highs: [$t('每日創 52 週新高的成分股多於創新低'), (c) => $t('平均 {0}% 對 {1}%', num(c.x, 1), num(c.y, 1))],
    leaders: [$t('領先股占比高於四週前'), (c) => $t('{0}% 對 {1}%', num(c.x, 1), num(c.y, 1))],
    follow: [$t('上週創新高的股票，本週續漲'), (c) => (c.n ? $t('{0} 檔，{1}% 上漲，中位數 {2}', c.n, num(c.up, 0), pc(c.x)) : $t('不足 10 檔'))],
    risk: [$t('高波動股對低波動股，高於 10 週平均'), (c) => $t('{0} 對 {1}', num(c.x), num(c.y))],
    credit: [$t('高收益債利差低於四週前'), (c) => $t('{0}% 對 {1}%', num(c.x), num(c.y))],
    vix: [$t('VIX 低於 20，也低於三個月 VIX'), (c) => $t('{0}，三個月 {1}', num(c.x), num(c.y))],
  }
  const box = (ok, tip = '') => `<i class="ck ${ok === 1 ? 'y' : ok === 0 ? 'n' : 'na'}"${tip ? ` data-tip="${esc(tip)}"` : ''}></i>`
  const passed = (S) => [S.checks.filter((c) => c.ok).length, S.checks.filter((c) => c.ok !== null).length]
  const STATE = { washout: $t('站上 20 日線的成分股不到兩成'), weak: $t('站上 50 日線的成分股少於四成'), mixed: $t('四成至六成半的成分股站上 50 日線'), strong: $t('超過六成半的成分股站上 50 日線') }

  // ---- 總覽 ---------------------------------------------------------------------------------------------------
  const PH = { success: 'var(--ph1)', warning: 'var(--ph2)', danger: 'var(--ph3)' }, phase = (p) => Object.keys(PH).find((k) => p.color?.includes(k)) ?? 'warning'
  const gauges = (x) => {
    const { S, R, PR, e, pe } = x, v = R?.verdict, now = v?.exposure, was = x.carry ? null : PR?.verdict?.exposure ?? v?.from, [a, b] = passed(S), ph = [...(R?.macro?.phases ?? [])].sort((a, b) => Object.keys(PH).indexOf(phase(a)) - Object.keys(PH).indexOf(phase(b))), old = PR?.macro?.phases ?? []
    const row = (t, body, cap) => `<div class="g"><h3>${t}</h3><div>${body}${cap ? `<p>${cap}</p>` : ''}</div></div>`
    return `<div class="gauges">
      ${now ? row($t('股票曝險'), `<div class="expo">${EXPO.map((n) => `<span class="${n === now ? 'on' : ''}${n === was && n !== now ? ' was' : ''}">${$n(n).replace(/於/, '於<br>')}</span>`).join('')}</div>`, txt(v.exposureNote) + (was && was !== now ? `<br><span class="dimt">${$t('上週：{0}', $n(was))}</span>` : '')) : ''}
      ${row($t('大市檢查'), `<div class="cks">${$t('{0}<b>{1}／{2}</b>', S.checks.map((c) => box(c.ok, $t('{0}：{1}（{2}）', c.ok === null ? $t('沒有數據') : c.ok ? $t('符合') : $t('不符合'), CHECK[c.id][0], CHECK[c.id][1](c)))).join(''), a, b)}</div>`, pe?.of ? $t('上週 {0}／{1}。{2}：{3}', pe.ok, pe.of, zh.state[S.state], STATE[S.state]) : $t('{0}：{1}', zh.state[S.state], STATE[S.state]))}
      ${S.stocks.some((r) => r.av) ? row($t('買點'), `<div class="bp">${[['turn', $t('出現買點')], ['tight', $t('均線密集')], ['back', $t('回到均線')]].map(([k, t]) => `<span><b>${S.stocks.filter((r) => Plan.ready[k](r.av)).length}</b> ${t}</span>`).join('')}</div>`, `<a href="#${x.w}/plan">${$t('看買入、SL 和 TP')}</a>`) : ''}
      ${nil(e.bubble) ? '' : row($t('泡沫評分'), `<div class="big"><b>${e.bubble}</b><span>${$t('／55{0}', pe && !nil(pe.bubble) ? $t('，上週 {0}', pe.bubble) : '')}</span>${C.spark(x.toc.weeks.filter((q) => q.w <= x.w && !nil(q.bubble)).map((q) => q.bubble), { w: 132, h: 30 })}</div>`)}
      ${ph.length ? row($t('後市機率'), C.stack(ph.map((p) => ({ n: plain(p.label), v: p.pct, c: PH[phase(p)], was: old.find((q) => phase(q) === phase(p))?.pct, more: p.desc }))), `<span class="lg">${ph.map((p) => { const o = old.find((q) => phase(q) === phase(p))?.pct; return `<span><i style="background:${PH[phase(p)]}"></i>${esc(plain(p.label).split('/')[0].trim())}${nil(o) || o === p.pct ? '' : $t('（{0}）', sg(p.pct - o, 0))}</span>` }).join('')}</span>`) : ''}
    </div>`
  }
  const INDEX = [['SPY', $t('標普 500')], ['QQQ', $t('那斯達克 100')], ['DIA', $t('道瓊工業')], ['IWM', $t('羅素 2000')], ['RSP', $t('標普等權重')], ['SOXX', $t('半導體')]]
  const yearLine = (t) => t.wc ?? []
  const indices = ({ S, carry }) => table({ id: 'idx', cls: 'led', card: (r) => r.s, rows: INDEX.filter(([s]) => S.tick[s]).map(([s, n]) => ({ s, n, t: S.tick[s] })), cols: [
    { t: $t('指數 ETF'), f: (r) => `<b>${r.s}</b> <span class="dimt">${r.n}</span>` }, { t: $t('收市'), c: 'n', f: (r) => num(r.t.c) }, ...(carry ? [{ t: $t('一日'), c: 'n', f: (r) => chg(r.t.d1) }] : []), { t: $t('一週'), c: 'n', f: (r) => chg(r.t.w) }, { t: $t('四週'), c: 'n', f: (r) => chg(r.t.w4) }, { t: $t('今年'), c: 'n x1', f: (r) => chg(r.t.ytd, 1) }, { t: $t('離 52 週高'), c: 'n x1', f: (r) => pc(r.t.off, 1) }, { t: $t('近一年'), c: 'n', f: (r) => C.spark(yearLine(r.t)) }] })
  // [reading, series, decimals, unit, how a change is written]
  const MACRO = [['VIX', 'vix', 2, '', 'pt'], ['10Y', 'y10', 2, '%', 'bp'], ['2Y', 'y2', 2, '%', 'bp'], ['HY', 'hy', 2, '%', 'bp'], ['DXY', 'dxy', 2, '', 'pct'], ['BRENT', 'brent', 2, '', 'pct'], ['BTC', 'btc', 0, '', 'pct'], ['P50', 'p50', 1, '%', 'pp'], ['LEAD', 'lead', 1, '%', 'pp']]
  const diff = (a, b, how) => (nil(a) || nil(b) ? '—' : how === 'bp' ? `${sg((a - b) * 100, 0)} bp` : how === 'pct' ? pc(100 * (a / b - 1), 1) : sg(a - b, how === 'pp' ? 1 : 2))
  const place = (list, now) => { const q = list.filter((v) => !nil(v)); return q.length < 40 || nil(now) ? null : { p: Math.round((100 * q.filter((v) => v < now).length) / q.length), n: q.length } }
  const meter = (o) => (o ? `<span class="meter" data-tip="${$t('近 {0} 週裡，有 {1}% 的週低於現在', o.n, o.p)}"><i style="left:${o.p}%"></i></span><span class="mp">${o.p}</span>` : '—')
  const macro = (x) => table({ id: 'mac', cls: 'led', rows: MACRO.filter(([k]) => x.S.read[k]), cols: [
    { t: $t('指標'), f: ([k]) => App.METRIC[k] + (x.S.read[k][3] && x.S.read[k][3] !== x.S.asof ? ` <span class="dimt">${$t('（到 {0}）', md(x.S.read[k][3]))}</span>` : '') }, { t: $t('現值'), c: 'n', f: ([k, , d, u]) => num(x.S.read[k][0], d) + u }, { t: $t('一週'), c: 'n', f: ([k, , , , how]) => diff(x.S.read[k][0], x.S.read[k][1], how) }, { t: $t('四週'), c: 'n', f: ([k, , , , how]) => diff(x.S.read[k][0], x.S.read[k][2], how) }, { t: $t('近一年'), c: 'n', f: ([, s]) => C.spark(past(x, s, 52)) }, { t: $t('三年位置'), c: 'n', tip: $t('現值排在近三年每週數值的第幾個百分位。0 是三年最低，100 是三年最高'), f: ([k, s]) => meter(place(past(x, s, 156), x.S.read[k][0])) }] })
  const moved = ({ S, carry }, by = carry ? 'd1' : 'wp') => (App.order.mv = [], `<table class="mini mv"><thead><tr><th>${carry ? md(S.asof) : $t('這一週')}</th><th>${$t('漲最多')}</th><th>${$t('最弱')}</th></tr></thead><tbody>${[['spdr', $t('板塊')], ['industry', $t('行業')], ['style', $t('風格')], ['country', $t('國家')]].map(([g, t]) => { const l = S.etfs.filter((e) => e.g.split(' ').includes(g) && e.s !== 'SPY' && !nil(e[by])).sort((a, b) => b[by] - a[by]), f = (q) => `<div class="fl">${q.map((e) => App.see(e.s, 'mv', `${esc($n(e.n))} ${chg(e[by], 1)}`, 'nm3', ` data-tip="${e.s}"`)).join('')}</div>`; if (l.length > 5) for (const { s } of [...l.slice(0, 3), ...l.slice(-3).reverse()]) if (!App.order.mv.includes(s)) App.order.mv.push(s); return l.length < 6 ? '' : `<tr><td>${t}</td><td>${f(l.slice(0, 3))}</td><td>${f(l.slice(-3).reverse())}</td></tr>` }).join('')}</tbody></table>`)
  /** The week's price levels for a symbol: the ones written in the report, or else the option walls and the two long averages. */
  const levels = (x, s = 'SPY') => {
    const own = x.R?.[s === 'SPY' ? 'levels' : `levels${s}`]; if (own?.length) return own
    const m = x.R?.metrics?.gamma, g = s === 'SPY' ? m : m?.[s.toLowerCase()], t = x.S.tick[s]; return [g && [g.callWall, 'Call Wall'], g && [g.putWall, 'Put Wall'], g && [g.gammaFlip, 'Zero Gamma'], [t.ma50, $t('50 日線')], [t.ma200, $t('200 日線')]].filter((q) => q && q[0]).map(([p, t]) => ({ p, t }))
  }
  /** The averages on every chart of daily prices, in the same colours everywhere. */
  const averages = (rows) => { const mean = (k) => { let q = 0; return rows.map((r, i) => { q += r[4] - (i >= k ? rows[i - k][4] : 0); return i >= k - 1 ? q / k : null }) }; return [{ n: $t('10 日線'), v: mean(10), c: D10 }, { n: $t('20 日線'), v: mean(20), c: S1 }, { n: $t('50 日線'), v: mean(50), c: D50 }, { n: $t('30 週線'), ...Volume.weekMean(rows, 30), c: W30 }, { n: $t('200 日線'), v: mean(200), c: D200 }] }
  const where = (close) => ([lo, , hi]) => (close > hi ? $t('價值區上方') : close < lo ? $t('價值區下方') : $t('價值區內'))

  // ---- charts that can be moved through: dragged to the side, zoomed with the wheel or two fingers. The gestures are in app.js
  const SPANS = [['m1', $t('1 個月'), 21], ['m3', $t('3 個月'), 63], ['m6', $t('6 個月'), 130], ['y1', $t('1 年'), 252], ['all', $t('全部'), Infinity]]
  /**
   * The stretch a chart shows, of n points on its time axis: the one chosen with the buttons, up to the last point, or where the reader has moved it. It stays when another week or another symbol comes in.
   * id: the place on the page. key: the name the choice is kept under. list: [[name, text, how many points], ...]. from: the first point there is something to draw for.
   */
  const stretch = (x, id, { key, n, from = 0, list = SPANS, first = 'm6' }) => {
    const v = (App.views[id] ??= { id }), on = list.find((q) => q[0] === App.ui(key, first)) ?? list.find((q) => q[0] === first), len = Math.min(n - from, v.free ? v.len : +on[2]); if (v.w !== x.w) v.back = 0
    const b = v.free ? Math.max(from + len, n - v.back) : n; return Object.assign(v, { a: b - len, b, n, from, w: x.w, on: on[0], span: +on[2] })
  }
  const spans = (v, key, list = SPANS) => `<div class="seg spans" role="group">${list.map(([k, t, d]) => `<button type="button" data-view="${esc(v.id)}" data-key="${key}" data-span="${k}" data-days="${d}" aria-pressed="${!v.free && k === v.on}">${t}</button>`).join('')}</div>`
  /** How to move it. direct: the wheel zooms without a click first. */
  const grip = (direct) => `<span class="hint"><span class="byhand">${$t('左右拖動，兩指縮放')}</span><span class="bymouse">${direct ? $t('拖動可以左右移，捲動可以縮放，連點兩下還原') : $t('拖動可以左右移。點一下圖再捲動，可以縮放。連點兩下還原')}</span></span>`
  const legend = (lines, more, { start = '', value = true, end = '' } = {}) => `<div class="legend day2">${start}${lines.map((l) => `<span><i style="background:${l.c}"></i>${l.n}</span>`).join('')}${value ? `<span><i class="box" style="background:var(--vpin)"></i>${$t('價值區，占七成成交')}</span>` : ''}${end}${more}</div>`
  /** The days on screen. v.room: the share of the plot that is kept free after the last day, for a trade plan; moved back in time, there are days in it too. */
  const cutOf = (rows, v) => rows.slice(Math.round(v.a), Math.max(Math.round(v.a) + 1, Math.round(v.b + ((v.b - v.a) * (v.room ?? 0)) / (1 - (v.room ?? 0)))))

  /** What this week's lists say a symbol closed at. */
  const listed = (x, s) => { const has = (l) => l.find((r) => r.s === s)?.c; return has(x.S.stocks) ?? has(x.S.etfs) ?? x.S.tick[s]?.c ?? x.now.stocks?.rows.find((r) => r[0] === s)?.[3] ?? has(x.S.gone) }
  /** Its days in data/prices/ up to the week on screen, at the prices of that week should the shares have been split since; or null. */
  const shelf = (x, s) => {
    const f = WEEKLY.shelves[Volume.shelf(s)], rows = f?.s[s] ? Volume.unpack(f.s[s], f.d).filter((r) => r[0] <= x.S.asof) : []; if (!rows.length) return null
    const k = listed(x, s) / rows.at(-1)[4]; return Math.abs(k - 1) > 0.02 ? rows.map((r) => [r[0], ...r.slice(1, 5).map((p) => p * k), r[5] / k]) : rows
  }
  /**
   * A symbol's days up to the week on screen: {rows, from: the first that has more than a close, at(days): the volume profile of some of them, with est when that is an estimate}, or null.
   * SPY and QQQ have five years with the volume at each price (data/days.js). Everything else has two years with the volume of each day (data/prices/), and a leader or a symbol of the watchlist also what the week's own file knows of six months, from hourly bars. Without the other file those six months are all there is.
   */
  const daysOf = (x, s) => {
    const fine = WEEKLY.daily?.[s]?.filter((r) => r[0] <= x.S.asof); if (fine?.length > 4) return { rows: fine, from: 0, at: (l) => Volume.at(l, Volume.stepFor(l.length)) }
    const own = x.now.charts?.s[s], half = own && Volume.unpack(own, x.now.charts.d), two = shelf(x, s), rows = two ?? half; if (!(rows?.length > 4)) return null
    const last = rows.slice(-Volume.CANDLES), six = own?.p && half.at(-1)[0] === last.at(-1)[0] ? Volume.known(own.p, last) : null
    return { rows, from: two ? 0 : rows.length - last.length, at: (l) => { const p = Volume.rough(l, six); return p && { ...p, est: !six || l[0][0] !== six.from || l.at(-1)[0] !== six.to } } }
  }
  /** Its days as the week's own charts have them, or null. A plan is always worked out from these where there are any, so that it comes to the same in the table of buy points and in the close-up. */
  const kept = (x, s) => { const q = x.now.charts?.s[s]; return q ? Volume.unpack(q, x.now.charts.d) : null }
  /** When a company reports next, as Nasdaq's calendar had it that week: {d: the day, t: before the open or after the close, soon: within a week}. Null when it is not on the calendar, undefined when that week has none. */
  const EARN = new WeakMap(), reports = (x, s) => {
    const e = x.S.earn; if (!e) return undefined; let m = EARN.get(e); if (!m) { m = new Map(); for (const [d, l] of Object.entries(e.d)) for (const q of l.split(' ')) m.set(q.replace(/[<>]$/, ''), [d, q.at(-1)]); EARN.set(e, m) }
    const [d, t] = m.get(s) ?? []; return d > x.S.asof ? { d, t: t === '<' ? $t('盤前') : t === '>' ? $t('盤後') : '', soon: Date.parse(d) - Date.parse(x.S.asof) <= 7 * 864e5 } : null
  }
  /** The same in a cell or a list, with what is not on it said so. */
  const reported = (x, s, e = reports(x, s)) => (e ? `<span${e.soon ? ' class="chip warn"' : ''} data-tip="${esc($t('Nasdaq 日曆的預計日期{0}，公司公布後可能會改', e.t ? $t('，{0}公布', e.t) : ''))}">${md(e.d)}</span>` : e === null ? `<span class="dimt" data-tip="${esc($t('Nasdaq 日曆到 {0} 為止沒有這一檔', md(x.S.earn.to)))}">—</span>` : '')
  /** What the week's report says about a symbol of the watchlist: {kind, stop, add}, where it is given up and where it is added to, if those are prices of its own; or null. */
  const held = (x, s) => { const h = x.R?.portfolio?.[0]?.holdings?.find((q) => q.ticker === s), own = (q) => (q && (!q.m || q.m === s) ? q.v : null); return h ? { kind: h.kind, stop: own(h.stop), add: own(h.add) } : null }
  /** The same two as levels for its chart. */
  const marks = (x, s) => { const h = held(x, s); return [h?.stop && { p: h.stop, t: $t('失效'), k: 'stop' }, h?.add && { p: h.add, t: $t('加碼'), k: 'add' }].filter(Boolean) }

  // ---- the trade plan of a close-up. The rules are in plan.js. A symbol of the watchlist goes by the lines of the week's report, and the reader can put in other prices
  const ROOM = 0.13, PRICES = ['buy', 'sl', 't1', 't2']
  /** The prices the reader has put in for a symbol, as {w: the week, d, c: its last day and close, all: the whole plan as it then was, and the ones put in}. They count from that week on, and in later weeks the whole plan stays as it was; at the prices of the week on screen, should the shares have been split since. */
  const typed = (x, s, rows) => {
    const e = App.ui('plans', {})[s]; if (!e || e.w > x.w) return {}
    const then = rows.findLast((r) => r[0] <= e.d)?.[4], k = then && Math.abs(then / e.c - 1) > 0.02 ? then / e.c : 1, own = e.w < x.w ? e.all : e; return Object.fromEntries(PRICES.filter((q) => own[q]).map((q) => [q, Plan.cent(own[q] * k)]))
  }
  /** {look: where the price stands among its averages, own: whether the report has lines for it, now(mine): the plan with the reader's prices in it, or null, set(k, v), clear(), since: the week those were put in}. Null for something that cannot be bought. */
  const planOf = (x, s, rows) => {
    if (s === 'DXY') return null
    const c = rows.at(-1)[4], look = Plan.look(rows), h = held(x, s), half = Math.min(Plan.STOP[0] * (look?.range ?? 0.1), Plan.STOP[1]), stop = (buy) => Plan.cent(buy * (1 - half)), own = (h?.stop && h.stop < c) || h?.add > c ? { kind: 'report', buy: Math.max(c, h.add ?? 0) } : null
    if (own) own.sl = h.stop && h.stop < own.buy ? h.stop : stop(own.buy)
    const now = (mine = typed(x, s, rows)) => {
      const line = App.ui('line', 0), base = (line && look && (Plan.turn(rows, line) ?? Plan.rule(look, line))) || own || (look && (Plan.turn(rows) ?? Plan.rule(look))), buy = mine.buy ?? base?.buy; if (!buy) return null
      return { ...Plan.make({ t1: mine.t1, t2: mine.t2, buy, sl: mine.sl ?? (base && base.sl < buy && !(mine.buy && base.kind === 'back') ? base.sl : stop(buy)) }), kind: mine.buy ? 'mine' : base.kind, was: mine.buy ? null : base.was, line: mine.buy ? null : base.line, mine }
    }
    const keep = (e) => { const all = { ...App.ui('plans', {}) }; if (e) all[s] = e; else delete all[s]; App.set('plans', all) }
    return { look, held: h, own: !!own, close: c, now, clear: () => keep(null), get since() { return App.ui('plans', {})[s]?.w }, set: (k, v) => {
      const mine = { ...typed(x, s, rows) }; if (v > 0) mine[k] = Plan.cent(v); else delete mine[k]
      const p = now(mine), bad = p ? Plan.wrong(p) : Object.keys(mine).length ? 'buy' : null; if (bad) return { buy: $t('先填買入價'), sl: $t('停損要低於買入價'), t1: $t('停利 1 要高於買入價'), t2: $t('停利 2 要高於停利 1') }[bad]
      keep(Object.keys(mine).length ? { w: x.w, d: rows.at(-1)[0], c, ...mine, all: Object.fromEntries(PRICES.map((q) => [q, p[q]])) } : null)
    } }
  }
  const away = (p, from) => 100 * (p / from - 1)
  /** The plan as the tooltip of its place on the chart. */
  const planTip = (p) => `<h6>${$t('交易計劃')}</h6>${[['var(--up)', 'TP2', p.t2], ['var(--up)', 'TP1', p.t1], ['var(--ink)', $t('買入'), p.buy], ['var(--down)', 'SL', p.sl]].map(([c, n, v]) => C.row(c, n, `${num(v)}${v === p.buy ? '' : ` ${pc(away(v, p.buy), 1)}`}`)).join('')}`

  /** A symbol's daily chart at a place on the page. pl: its trade plan, see planOf. Returns {rows, lines, v: the stretch, seen(): the days on screen, now(): their volume profile, legend, html}, or null when there is nothing to draw. */
  const daily = (x, s, id, { H, lv = marks(x, s), side = 96, tags = true, direct, plan }) => {
    const e = daysOf(x, s); if (!e) return null
    const { rows, from } = e, lines = averages(rows).filter((l) => l.v.some((v) => v !== null)), v = stretch(x, id, { key: 'span2', n: rows.length, from }), pl = plan && planOf(x, s, kept(x, s) ?? rows), ev = plan && reports(x, s), on = () => { const p = pl && App.ui('plan', true) ? pl.now() : null; v.room = p ? ROOM : 0; return p && { ...p, tip: planTip(p) } }, first = on(), seen = () => cutOf(rows, v), now = () => e.at(seen())
    // the report's two lines are the plan's, as long as nobody has changed them
    const levels = first ? lv.filter((l) => !PRICES.some((q) => first[q] === l.p)) : lv, button = pl ? `<button type="button" class="lgb" data-planon aria-pressed="${App.ui('plan', true)}"><i class="ck ${App.ui('plan', true) ? 'y' : 'n'}"></i>${$t('交易計劃')}</button>` : ''
    return { rows, lines, v, pl, seen, now, legend: legend(lines, grip(direct), { value: !!now(), end: button }), html: C.days({ rows, view: v, lines, levels, plan: pl ? on : undefined, event: ev && { n: ahead(rows.at(-1)[0], ev.d), t: $t('財報 {0}', md(ev.d)) }, profile: () => { const p = now(); return p && { ...p, n: $t('圖上範圍') } }, H, side: Math.max(side, pl && first && innerWidth >= 760 ? 146 : 0), tags, label: $t('{0} 日線與成交量分布', s) }) }
  }
  /** Weekdays from one day to a later one, near enough to sessions for a place on a chart. */
  const ahead = (a, b) => { let n = 0; for (let t = Date.parse(a) + 864e5; t <= Date.parse(b); t += 864e5) if (new Date(t).getUTCDay() % 6) n++; return n }
  const rough = (p) => (p?.est ? `<span class="dimt" data-tip="${$t('沒有每個價位的成交量，用每天的高低價和成交量估算')}">${$t('（約數）')}</span>` : '')
  const period = (l, w) => { const day = l[0][0].slice(0, 4) === w.slice(0, 4) ? md : ymd; return $t('{0} 至 {1}', day(l[0][0]), day(l.at(-1)[0])) }

  // SPY and QQQ on the overview, up to the end of the week on screen
  const dayChart = (x) => block('day', () => {
    const all = window.WEEKLY.daily; if (!all?.SPY?.length) return none($t('讀不到 data/days.js。執行 node scripts/weekly.mjs scan 會重新下載。'))
    const s = all[App.ui('sym', 'SPY')] ? App.ui('sym', 'SPY') : 'SPY', rows = all[s].filter((r) => r[0] <= x.S.asof), n = rows.length, close = rows[n - 1][4], v = stretch(x, 'day', { key: 'span', n }), lines = averages(rows)
    // the volume at price: of the days on screen, or of four weeks or one week, which need five-minute bars and so start in October 2026
    const W = Volume.weeks(rows, x.w), have = [['on', $t('圖上範圍')], ['w4', $t('四週')], ['w1', $t('這一週')]].filter(([k]) => k === 'on' || W[k]), on = have.find(([k]) => k === App.ui('vp', 'on')) ?? have[0], seen = () => cutOf(rows, v), at = (l) => Volume.at(l, Volume.stepFor(l.length))
    const profile = () => { const p = at(on[0] === 'on' ? seen() : W[on[0]]); return p && { ...p, n: on[1] } }
    const place = where(close), p1 = W.w1 && at(W.w1).va, p0 = W.w0 && at(W.w0).va, moved = p1 && p0 && (p1[0] > p0[0] && p1[2] > p0[2] ? $t('這一週的價值區比上一週上移。') : p1[0] < p0[0] && p1[2] < p0[2] ? $t('這一週的價值區比上一週下移。') : $t('這一週的價值區和上一週重疊。'))
    const values = () => {
      const l = seen(), coarse = l.length < 40 && l.some((r) => r[5] !== 'f') // few days, and only hourly bars or none for some of them
      return `<table class="mini vpt"><thead><tr><th>${$t('{0} 成交量分布', s)}</th><th class="n">VAL</th><th class="n">POC</th><th class="n">VAH</th><th>${$t('收市 {0}', num(close))}</th></tr></thead><tbody>${[['on', $t('圖上範圍'), l], ['w4', $t('四週'), W.w4], ['w1', $t('這一週'), W.w1], ['w0', $t('上一週'), W.w0]].filter((q) => q[2]).map(([k, t, d]) => { const p = at(d)?.va; return p ? `<tr><td>${t}<span class="dimt x1"> ${k === 'on' ? period(d, x.w) : $t('{0} 起', md(d[0][0]))}</span>${k === 'on' && coarse ? `<span class="dimt" data-tip="${$t('這段日子沒有五分鐘線，只能用小時線或日線估算')}">${$t('（約數）')}</span>` : ''}</td>${p.map((q) => `<td class="n">${C.price(q)}</td>`).join('')}<td>${place(p)}</td></tr>` : '' }).join('')}</tbody></table>${moved ? `<p class="dimt">${moved}</p>` : ''}`
    }
    const phone = innerWidth < 760, H = App.zoom || (phone ? 440 : Math.round(Math.max(460, Math.min(800, innerHeight * 0.72))))
    return `<div class="tools day"><div class="syms" role="group">${Object.keys(all).map((k) => `<button type="button" data-ui="sym" data-v="${k}" data-live-of="day" aria-pressed="${k === s}">${k}</button>`).join('')}</div>
        ${spans(v, 'span')}
        ${have.length > 1 ? `<div class="pick"><span>${$t('成交量分布')}</span>${seg('vp', have, on[0], 'day')}</div>` : ''}<div class="seg zoomb"><button type="button" data-zoom>${App.zoom ? $t('退出全螢幕') : $t('全螢幕')}</button></div></div>
      ${legend(lines, grip(App.zoom), { start: App.zoom ? `<b>${ymd(x.w)}</b>` : '' })}
      <div class="hang">${C.days({ rows, view: v, lines, levels: levels(x, s), profile, H, label: $t('{0} 日線、關鍵價位與成交量分布', s) })}</div>${block('dayT', values)}`
  })
  const calendar = (R) => (R?.calendar?.length ? `<ol class="cal">${R.calendar.map((c) => `<li class="${c.hot ? 'hot' : ''}"><time>${$t('{0}<small>週{1}</small>', md(c.d), App.weekday(c.d))}</time><div><b>${txt(c.what)}</b>${c.t ? `<span class="dimt"> ${esc(c.t)}</span>` : ''}${c.why ? `<p>${txt(c.why)}</p>` : ''}</div></li>`).join('')}</ol>` : '')

  /** The last day in a few lines, for a week that has no report of its own yet: what moved, which leaders came to a buy point, and what of the last report has been met. */
  const today = (x) => {
    const { S, R, L } = x, day = md(S.asof), i = L ? dayEnd(x) : 0, was = i > 0 ? L.d.p50[i - 1] : null, list = (l) => l.map((h, k) => (k < l.length - 1 ? `<span class="nb">${h}${$t('、').trim()}</span>${App.gap || '<wbr>'}` : h)).join(''); App.order.day = [] // a comma stays with what is in front of it
    const see = (s, html) => (App.order.day.push(s), App.see(s, 'day', html, 'nm3')), row = (t, b) => `<dt>${t}</dt><dd>${b}</dd>`
    const spdr = S.etfs.filter((e) => inG(e, 'spdr') && !nil(e.d1)).sort((a, b) => b.d1 - a.d1), names = (l) => list(l.map((e) => see(e.s, `${esc($n(e.n))} ${chg(e.d1, 1)}`))), n = (k) => S.stocks.filter((r) => Plan.ready[k](r.av)), turn = n('turn')
    const lines = (R.portfolio?.[0]?.holdings ?? []).flatMap((h) => ['stop', 'add'].map((k) => ({ h, k, c: rule(h, k) }))).filter((q) => q.c).map((q) => ({ ...q, j: judge(S, q.c) })).filter((q) => q.j), met = lines.filter((q) => q.j.met), next = lines.filter((q) => !q.j.met).sort((a, b) => a.j.far - b.j.far)[0], cond = (R.triggers ?? []).filter((c) => c.m && judge(S, c)), yes = cond.filter((c) => judge(S, c).met)
    return `<h1>${phrases($t('{0} 收市：SPY {1}，{2}% 的成分股站上 50 日線', day, pc(S.tick.SPY.d1), num(S.now.p50, 0)))}</h1><dl class="why day">
      ${row($t('大市'), list(INDEX.filter(([s]) => S.tick[s]).map(([s]) => see(s, `${s} ${chg(S.tick[s].d1, 1)}`))) + $t('。') + App.gap + (nil(was) ? '' : $t('站上 50 日線的比例，前一天是 {0}%。', num(was, 0))))}
      ${spdr.length > 5 ? row($t('11 個板塊'), $t('最強 {0}；最弱 {1}。', names(spdr.slice(0, 3)), names(spdr.slice(-3).reverse()))) : ''}
      ${row($t('買點'), `${turn.length ? $t('{0} 檔出現買點：{1}。', turn.length, list(turn.map((r) => see(r.s, `<b>${r.s}</b>`)))) : $t('沒有領先股出現買點。')}${App.gap}${$t('均線密集 {0} 檔，回到均線 {1} 檔。', n('tight').length, n('back').length)}<a href="#${x.w}/plan">${$t('看買入、SL 和 TP')}</a>`)}
      ${lines.length ? row($t('觀察'), `${met.length ? met.map((q) => (q.k === 'stop' ? $t('{0} 已到失效線（{1}）', `<b>${q.h.ticker}</b>`, says(q.c, q.h.ticker)) : $t('{0} 已到加碼線（{1}）', `<b>${q.h.ticker}</b>`, says(q.c, q.h.ticker)))).join($t('；')) + $t('。') : $t('沒有碰到失效線或加碼線。')}${next ? App.gap + (next.k === 'stop' ? $t('最近的是 {0} 的失效線，還差 {1}。', next.h.ticker, next.j.gap) : $t('最近的是 {0} 的加碼線，還差 {1}。', next.h.ticker, next.j.gap)) : ''}<a href="#${x.w}/watch">${$t('看觀察名單')}</a>`) : ''}
      ${cond.length ? row($t('週報的條件'), `${$t('{0} 個裡有 {1} 個成立', cond.length, yes.length)}${yes.length ? $t('：{0}。', yes.map((c) => txt(c.text)).join($t('；'))) : $t('。')}`) : ''}
      ${R.verdict?.headline ? row($t('週報的判斷'), `${txt(R.verdict.headline)} <a href="#${x.carry}/overview">${ymd(x.carry)}</a>`) : ''}</dl>`
  }
  T.overview = (x) => {
    const { S, R } = x, v = R?.verdict, wh = R?.macro?.whatHappened ?? [], why = v?.reasons ?? []
    return `<section class="hero"><div>${x.carry ? today(x) : `<h1>${phrases(v?.headline || R?.changeNote || $t('{0}：{1}% 的成分股站上 50 日線', zh.state[S.state], num(S.now.p50, 0)))}</h1>
      ${why.length ? `<dl class="why">${why.map((q) => `<dt>${txt(q.bold)}</dt><dd>${txt(q.text)}</dd>`).join('')}</dl>` : wh.length ? `<ul class="why0">${wh.map((q) => `<li>${txt(q.bold.replace(/[:：]\s*$/, ''))}</li>`).join('')}</ul>` : R ? '' : none(NOREPORT)}`}</div>${gauges(x)}</section>
      ${sec($t('SPY、QQQ 與關鍵價位'), x.carry ? $t('日線圖。右邊的價位來自 {0} 的週報，藍色的是成交量分布的 VAH、POC、VAL。', md(x.carry)) : $t('日線圖。右邊的價位來自這一週的分析，藍色的是成交量分布的 VAH、POC、VAL。'), dayChart(x))}
      ${sec($t('讀數'), $t('{0} 收市對 {1} 收市。bp 是基點，100 bp 等於 1 個百分點。', ymd(S.prev), ymd(S.asof)), `<div class="two rd"><div>${indices(x)}${moved(x)}</div>${macro(x)}</div>`)}
      ${wh.length ? sec($t('這一週發生什麼'), '', paras(wh)) : ''}
      ${R?.calendar?.length ? sec($t('接下來看什麼'), '', calendar(R)) : ''}`
  }

  // ---- 事件 ------------------------------------------------------------------------------------------------------
  const TONE = { success: 'up', warning: 'warn', danger: 'down' }, impact = (e) => TONE[Object.keys(TONE).find((k) => e.impactColor?.includes(k))] ?? ''
  const TAG = { Volatility: $t('波動'), Market: $t('大盤'), Macro: $t('宏觀'), Rotation: $t('輪動'), Earnings: $t('財報'), Breadth: $t('市寬'), Commodity: $t('商品'), Commodities: $t('商品'), GEX: $t('選擇權'), Credit: $t('信用'), Space: $t('太空'), Regulation: $t('監管'), Rates: $t('利率'), Energy: $t('能源'), Crypto: $t('加密貨幣'), Semis: $t('半導體'), IPO: $t('新股'), Politics: $t('政治'), 'M&A': $t('併購'), Policy: $t('政策') }
  const NEWS = { good: $t('好消息'), bad: $t('壞消息'), mixed: $t('好壞參半') }, MOVED = { up: $t('大盤上漲'), flat: $t('大盤沒什麼反應'), down: $t('大盤下跌') }
  T.events = (x) => {
    if (x.carry) return sec($t('事件'), '', none($t('這一週的事件在週末整理。上一份在 {0}。', `<a href="#${x.carry}/events">${ymd(x.carry)}</a>`)))
    const ev = x.R?.macro?.events ?? []; if (!ev.length) return sec($t('事件'), '', none(x.R ? $t('這一週的舊週報沒有事件清單。') : NOREPORT))
    const bad = ev.filter((e) => e.news === 'bad'), good = ev.filter((e) => e.news === 'good'), hold = bad.filter((e) => e.moved !== 'down').length, fade = good.filter((e) => e.moved !== 'up').length
    const sum = bad.length + good.length ? `<div class="react">${[[hold, bad, $t('件壞消息出來後，大盤沒有明顯跌')], [fade, good, $t('件好消息出來後，大盤沒有漲')]].filter((q) => q[1].length).map(([k, l, t]) => `<div><b>${$t('{0}／{1}', k, l.length)}</b><span>${t}</span></div>`).join('')}<p>${$t('壞消息跌不下去，通常代表賣壓出得差不多；好消息漲不上去則相反。看的是標普 500 當天的反應，跌不到 0.5% 算沒有明顯跌。')}</p></div>` : ''
    return sec($t('消息與市場反應'), '', sum + `<div class="evs">${ev.map((e, i) => `<details class="ev"${i < 2 ? ' open' : ''}><summary><span class="tag">${esc(TAG[e.tag] ?? e.tag)}</span><span class="tt">${txt(e.title)}</span><span class="im ${impact(e)}">${txt(e.impact)}</span></summary><div class="evb"><div><h4>${$t('為什麼重要')}</h4>${prose(e.why)}<h4>${$t('處理')}</h4>${prose(e.action)}${e.react ? `<h4>${$t('{0}，{1}', NEWS[e.news], MOVED[e.moved])}</h4>${prose(e.react)}` : ''}${srcs(e.src)}</div><div><h4>${$t('經過')}</h4>${points(e.fact)}</div></div></details>`).join('')}</div>`, `<button type="button" class="link" data-all=".ev">${$t('全部展開')}</button>`)
      + (x.R.macro.plan?.length ? sec($t('對下週的影響'), '', paras(x.R.macro.plan)) : '')
  }

  // ---- 大市 --------------------------------------------------------------------------------------------------------
  const RD = [['126', $t('半年'), 126], ['252', $t('一年'), 252], ['756', $t('三年'), 756]]
  // 2001-2026, every trading day, members of that day; tested in the daily scanner project on 2026-12-25
  const AFTER = [['washout', $t('超跌：站上 20 日線的不到 20%'), 566, 2.46, $t('+0.7 至 +3.1')], ['weak', $t('偏弱：站上 50 日線的少於 40%'), 1289, 2.03, $t('+0.6 至 +2.5')], ['mixed', $t('中性：40% 至 65%'), 2279, 0.29, $t('−1.3 至 −0.2')], ['strong', $t('強勢：多於 65%'), 2946, 0.59, $t('−1.0 至 +0.4')], ['', $t('所有日子'), 6514, 0.77, '']]
  // 2017-03 to 2026-11, weekly, nine checks (credit spreads only go back three years). SPY over the next 20 sessions:
  // [checks met, weeks, average, % that rose, % that closed more than 5% down on the way, worst]
  const SCORE = [[$t('0 至 3 項'), 108, 2.31, 71, 22, -16.1], [$t('4 至 6 項'), 141, 0.31, 62, 21, -31], [$t('7 至 9 項'), 252, 0.96, 71, 12, -29], [$t('所有週'), 501, 1.07, 68, 17, -31]]
  const bars = (rows, { d = 2, u = '', max } = {}) => { const m = max ?? Math.max(...rows.map((r) => Math.abs(r.v)), 0.01), neg = rows.some((r) => r.v < 0); return `<div class="bars ${neg ? 'both' : ''}">${rows.map((r) => `<div class="br"><span>${esc(r.n)}</span><div><i class="${r.v < 0 ? 'neg' : ''}" style="width:${((neg ? 50 : 100) * Math.abs(r.v)) / m}%"></i></div><b>${sg(r.v, d)}${u}</b></div>`).join('')}</div>` }
  /** The stocks that moved most, with their closing price. id: which list of S.week. */
  const movers = (x, id) => { const list = x.S.week[id], px = new Map(x.K?.rows.map((r) => [r[0], r[3]])); App.order[id] = list.map((r) => r.s); return `<table class="mini mo"><tbody>${list.map((r) => `<tr class="has"><td>${App.see(r.s, id)} <span class="dimt">${esc(r.n)}</span></td><td class="n">${num(px.get(r.s))}</td><td class="n">${nil(r.c) ? chg(r.w, 1) : sg(r.c)}</td></tr>`).join('')}</tbody></table>` }

  // the sectors that lead when people take risks, then the four that people hide in
  const SECT = [['XLK', $n('科技')], ['XLC', $n('通訊')], ['XLY', $n('可選消費')], ['XLF', $n('金融')], ['XLI', $n('工業')], ['XLB', $n('原物料')], ['XLE', $n('能源')], ['XLP', $n('必需消費')], ['XLV', $n('醫療')], ['XLU', $n('公用事業')], ['XLRE', $n('房地產')]]
  /** The share of each sector's members above their 20-day average, day by day, the last sixty with the newest on top. */
  const sectorDays = (x) => {
    const L = x.L.d, end = dayEnd(x), all = Array.from({ length: 60 }, (_, k) => end - k).filter((i) => i >= 0 && SECT.every(([k]) => !nil(L[k][i]))), n = Math.max(20, App.ui('more-days', 0)), show = all.slice(0, n), sum = (i) => SECT.reduce((a, [k]) => a + L[k][i], 0)
    return `<div class="tw"><table class="grid days"><thead><tr><th>${$t('日期')}</th><th>${$t('分數')}</th><th>${$t('標普 500')}</th>${SECT.map(([k, t]) => `<th data-tip="${k}">${t}</th>`).join('')}</tr></thead><tbody>${show.map((i) => `<tr><th>${md(L.d[i])}</th><td><b>${sum(i)}</b></td><td>${heat(L.p20[i], num(L.p20[i], 0), $t('{0}，{1}：{2}%', $t('標普 500'), ymd(L.d[i]), num(L.p20[i], 0)))}</td>${SECT.map(([k, t]) => `<td>${heat(L[k][i], L[k][i], $t('{0}，{1}：{2}%', t, ymd(L.d[i]), L[k][i]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${all.length > n ? `<button type="button" class="more" data-more="days" data-n="60">${$t('再顯示 {0} 天', all.length - n)}</button>` : ''}<p class="fine">${$t('分數低不等於不好買：2001 至 2026 年，400 以下之後 20 日標普平均 +1.72%，400 至 700 是 +0.30%，700 以上是 +0.70%，所有日子是 +0.77%。2001 年起的測試用整個指數站上 20 日線的比例代替，乘 11 差不多就是這個分數。')}</p>`
  }
  T.market = (x) => {
    const { S, R, toc } = x, has = x.L && dayEnd(x) > 60, n = has ? dayEnd(x) + 1 : 0, all = (k) => x.L.d[k].slice(0, n), days = has ? all('d') : [], wk = S.week
    // the daily charts of this page show the same stretch and move together; the weekly one has its own
    const view = has && stretch(x, 'mkt', { key: 'dr', n, list: RD, first: '252' })
    const seen = toc.weeks.filter((q) => q.w <= x.w && q.chk).slice(-26)
    const checks = `<div class="tw"><table class="chk"><thead><tr><th>${$t('條件')}</th><th>${$t('本週讀數')}</th><th class="n">${$t('近 {0} 週', seen.length)}</th></tr></thead><tbody>${S.checks.map((c, i) => `<tr><td>${box(c.ok)} ${CHECK[c.id][0]}</td><td class="num">${CHECK[c.id][1](c)}</td><td class="n"><span class="run">${seen.map((q) => box(q.chk[i] === '1' ? 1 : q.chk[i] === '0' ? 0 : null, $t('{0}：{1}', ymd(q.w), q.chk[i] === '1' ? $t('符合') : q.chk[i] === '0' ? $t('不符合') : $t('沒有數據')))).join('')}</span></td></tr>`).join('')}</tbody></table></div>`
    const byDay = has && !!x.L.d.XLK && App.ui('gby', x.carry ? 'd' : 'w') === 'd'
    const okline = past(x, 'ok', Infinity), met = okline.filter((v) => !nil(v)).length, okv = met > 20 && stretch(x, 'chk', { key: 'chk', n: okline.length, from: okline.findIndex((v) => !nil(v)), list: [['all', '', 156]], first: 'all' }), g = S.grid
    return `${sec($t('{0}：{1}% 的成分股站上 50 日線', zh.state[S.state], num(S.now.p50, 0)), $t('上週 {0}%，四週前 {1}%。{2}{3}', num(S.w1.p50, 0), num(S.w4.p50, 0), S.washWeek ? $t('本週出現超跌。') : S.wash ? $t('最近一次超跌是 {0}。', ymd(S.wash)) : '', S.thrustWeek ? $t('本週出現市寬推力（十日內由很少股票上漲，變成大部分上漲）。') : ''), note(R?.notes?.breadth) + (has ? C.line({ x: days, view, h: 400, label: $t('站上均線的成分股比例與 SPY'), panels: [{ share: 0.8, name: 'SPY', s: [{ n: 'SPY', v: all('spy'), c: GREY }] }, { share: 1.6, name: $t('標普 500 成分股站上均線的比例'), lo: 0, hi: 100, axis: (v) => `${v}%`, fmt: (v) => `${num(v, 0)}%`, ref: [{ v: 20, n: '20' }, { v: 40, n: '40' }, { v: 65, n: '65' }], s: [{ n: $t('20 日線'), v: all('p20'), c: S1, w: 1.2 }, { n: $t('200 日線'), v: all('p200'), c: D200, w: 1.5 }, { n: $t('50 日線'), v: all('p50'), c: D50, w: 2.4 }] }] }) + `<div class="legend"><span><i style="background:${D50}"></i>${$t('50 日線')}</span><span><i style="background:${D200}"></i>${$t('200 日線')}</span><span><i style="background:${S1}"></i>${$t('20 日線')}</span>${grip()}</div>` : ''), has ? spans(view, 'dr', RD) : '')}
      ${sec($t('大市檢查表'), $t('本週符合 {0}。每一項只是比較兩個數字，不靠判斷。', passed(S).join($t('／'))), `<div class="two w73"><div>${checks}</div><div>${okv ? `<h3>${$t('符合的項數，近三年')}</h3>${C.line({ x: weeksOf(x, Infinity), view: okv, h: 170, right: 30, left: 26, label: $t('大市檢查表每週符合的項數'), panels: [{ lo: 0, hi: 10, fmt: (v) => `${v}`, s: [{ n: $t('符合項數'), v: okline, c: S1, w: 1.6, wash: true }] }] })}` : ''}<h3>${$t('項數多，之後會漲得多嗎？')}</h3><table class="mini ev0"><thead><tr><th>${$t('當週符合')}</th><th class="n">${$t('週數')}</th><th class="n">${$t('四週平均')}</th><th class="n">${$t('上漲機會')}</th><th class="n" data-tip="${$t('之後四週內，收市價曾經比當週低超過 5%')}">${$t('途中跌逾 5%')}</th><th class="n">${$t('最差')}</th></tr></thead><tbody>${SCORE.map(([a, b, c, d, e, f]) => `<tr><td>${a}</td><td class="n">${b}</td><td class="n">${pc(c)}</td><td class="n">${d}%</td><td class="n">${e}%</td><td class="n">${pc(f, 0)}</td></tr>`).join('')}</tbody></table><p class="fine">${$t('不會。符合最少的週多半已經跌了一段，之後反彈較大，但途中再跌超過 5% 的機會也接近兩倍，而且上漲機會一樣是 71%。最差的兩次都在 2020 年 2 月，當時的讀數並不差。所以項數少代表波動大，不代表該賣，也不代表穩賺。')}</p><p class="fine">${$t('SPY 2017 年 3 月至 2026 年 11 月，每週一次。不含信用利差一項，因為只有三年數據。')}</p></div></div>`)}
      ${sec($t('板塊內站上 20 日線的比例'), byDay ? $t('每行是一個交易日，每格是該板塊當天的百分比。分數是 11 個板塊加總，700 以上偏強，400 以下偏弱。') : $t('每格是一個板塊在該週收市時的百分比。最下面一行是 11 個板塊加總，700 以上偏強，400 以下偏弱。'), byDay ? sectorDays(x) : `<div class="tw"><table class="grid"><thead><tr><th></th>${g.d.map((d, i) => `<th>${i % 3 === (g.d.length - 1) % 3 ? md(d) : ''}</th>`).join('')}</tr></thead><tbody>${[...g.rows].sort((a, b) => b.v.at(-1) - a.v.at(-1)).map((r) => `<tr><th>${$n(r.zh)}</th>${r.v.map((v, i) => `<td>${heat(v, v, $t('{0}，{1}：{2}%', $n(r.zh), ymd(g.d[i]), v))}</td>`).join('')}</tr>`).join('')}<tr class="tot"><th>${$t('總分')}</th>${g.score.map((v, i) => `<td>${heat(v / 11, v, $t('總分，{0}：{1}', ymd(g.d[i]), v))}</td>`).join('')}</tr></tbody></table></div>`, has && x.L.d.XLK ? seg('gby', [['w', $t('每週')], ['d', $t('每日')]], byDay ? 'd' : 'w') : '')}
      ${sec($t('指數裡面'), $t('標普 500 的 {0} 檔成分股，{1}% 上漲，{2}% 跑贏 SPY 的 {3}，中位數 {4}。點一檔可以看走勢圖。', wk.n, num(wk.up, 0), num(wk.beat, 0), pc(S.tick.SPY.w), pc(wk.median)), `<div class="four">${wk.sectors.length ? `<div><h3>${$t('各板塊貢獻（百分點）')}</h3>${bars(wk.sectors.map((s) => ({ n: $n(s.zh), v: s.c })))}</div><div><h3>${$t('拉升最多（百分點）')}</h3>${movers(x, 'push')}<h3>${$t('拖累最多（百分點）')}</h3>${movers(x, 'drag')}</div>` : ''}<div><h3>${$t('漲幅最大')}</h3>${movers(x, 'best')}</div><div><h3>${$t('跌幅最大')}</h3>${movers(x, 'worst')}</div></div>${wk.sectors.length ? `<p class="fine">${$t('貢獻用市值估算，和指數公司的正式數字會有小差距。')}</p>` : ''}`)}
      ${has ? sec($t('創新高與創新低'), $t('每日創 52 週新高的檔數減去創新低的檔數。左邊是標普 500，右邊是市值 20 億美元以上、成交夠大的約 1,800 檔美股。'), `<div class="two">${['net', 'wide'].map((k, i) => `<div><h3>${i ? $t('約 1,800 檔美股') : $t('標普 500')}</h3>${C.line({ x: days, view, h: 210, right: 44, label: i ? $t('全市場新高減新低') : $t('標普 500 新高減新低'), panels: [{ zero: true, fmt: (v) => sg(v, 0), s: [{ n: $t('新高減新低'), v: all(k), bar: true, sign: true, c: S1 }, { n: $t('10 日平均'), v: C.sma(all(k), 10), c: S1, w: 1.6 }] }] })}</div>`).join('')}</div>`) + sec($t('領先股數目'), $t('全部美股裡，通過領先股條件的檔數，加上 13 日與 63 日平均。數目跌穿長平均，代表能買的股票愈來愈少。'), `${(() => { const q = all('n'), a = C.ema(q, 13), b = C.ema(q, 63); return C.line({ x: days, view, h: 230, label: $t('領先股數目與平均'), panels: [{ fmt: (v) => num(v, 0), s: [{ n: $t('領先股數目'), v: q, c: GREY, w: 1.2 }, { n: $t('13 日平均'), v: a, c: S1 }, { n: $t('63 日平均'), v: b, c: S2 }] }] }) })()}<div class="legend"><span><i style="background:${GREY}"></i>${$t('每日數目')}</span><span><i style="background:${S1}"></i>${$t('13 日平均')}</span><span><i style="background:${S2}"></i>${$t('63 日平均')}</span></div>`) : ''}
      ${sec($t('這種市況之後，標普通常怎樣走'), $t('2001 至 2026 年，每個交易日用當天的成分股計算。'), `<div class="tw"><table class="mini wide"><thead><tr><th>${$t('當天狀態')}</th><th class="n">${$t('日數')}</th><th class="n">${$t('之後 20 日平均')}</th><th class="n">${$t('和平時相差（95% 區間）')}</th></tr></thead><tbody>${AFTER.map(([k, t, a, b, c]) => `<tr class="${k === S.state ? 'now' : ''}"><td>${t}${k === S.state ? $t('　<b>現在</b>') : ''}</td><td class="n">${num(a, 0)}</td><td class="n">${pc(b)}</td><td class="n">${c}</td></tr>`).join('')}</tbody></table></div><p class="fine">${$t('市場最差的時候，之後的平均回報反而較高，但途中的跌幅也較大。「中性」偏低主要來自 2001 至 2009 年。')}</p>`)}`
  }

  // ---- 輪動 -----------------------------------------------------------------------------------------------------------
  const quad = (k) => (k ? `<span class="qd ${k}">${zh.quad[k]}</span>` : '—')
  const strip = (h, d, name) => `<span class="strip">${h.map((v, i) => heat(nil(v) ? null : Math.min(100, v * 1.6), '', $t('{0}，{1}：{2}', name, 8 - i === 1 ? $t('本週') : $t('{0} 週前', 7 - i), nil(v) ? $t('沒有數據') : v + '%'))).join('')}</span>`
  const score = (v) => (nil(v) ? '<i class="hc na"></i>' : `<i class="hc ${v >= 0 ? 'pos' : 'min'} ${Math.abs(v) >= 9 ? 'hi' : ''}" style="--p:${Math.min(100, Math.abs(v) * 6.5).toFixed(0)}">${sg(v, 1)}</i>`)
  const GROUPS = [['sector', $t('板塊')], ['industry', $t('行業')], ['style', $t('風格')], ['factor', $t('因子')], ['country', $t('國家')], ['asset', $t('資產')], ['commod', $t('商品')]], inG = (e, g) => e.g.split(' ').includes(g)

  // The stocks behind a row, from data/weeks/<week>.stocks.js. all: rank among every stock, idx: rank inside the index, m: marks (see detail() in calc.mjs)
  const stock = (r) => ({ s: r[0], ind: r[1], sec: r[2], c: r[3], w: r[4], w4: r[5], all: r[6], idx: r[7], off: r[8], m: r[9], pts: r[10], cap: r[11], wt: r[12] })
  const leads = (r, rank) => r[rank] >= 80 && (r.m & 7) === 7, has = (r, bit) => box(r.m & bit ? 1 : 0), firm = (r) => esc(WEEKLY.company?.[r.s] ?? ''), who = (r, of) => `<td>${nil(r.c) ? `<b>${r.s}</b>` : App.see(r.s, of)}<small>${firm(r)}</small></td><td class="nm x1">${firm(r)}</td>`, price = (r) => `<td class="n">${num(r.c)}<small>${chg(r.w, 1)}</small></td><td class="n x1">${chg(r.w, 1)}</td>`, PRICE = `<th class="n">${$t('收市')}<small>${$t('一週')}</small></th><th class="n x1">${$t('一週')}</th>`, line = (r, hide) => { const c = [!nil(r.c) && 'has', hide && 'rest'].filter(Boolean).join(' '); return `<tr${c ? ` class="${c}"` : ''}>` }
  const lacks = (r, rank) => [nil(r[rank]) ? $t('上市未滿三個月，還沒有排名') : r[rank] < 80 && $t('三個月漲幅只勝過 {0}%，要 80%', r[rank]), !(r.m & 1) && (nil(r.off) ? $t('上市未滿一年，沒有 52 週高可以比') : $t('離 52 週高 {0}，要在 15% 以內', pc(r.off, 1))), !(r.m & 2) && $t('低於 21 日線'), !(r.m & 4) && $t('低於 50 日線')].filter(Boolean).join($t('；')) || $t('四個條件都符合')
  const some = (l, n) => l.slice(0, n).map((r) => r.s).join($t('、')) + (l.length > n ? ` ${$t('等 {0} 檔', l.length)}` : '')
  // an industry's count leaves out stocks listed for under three months; a theme's count has everything on its list
  const split = (l, every) => { const q = l.filter((r) => every || !nil(r.all)).sort((a, b) => (b.all ?? -1) - (a.all ?? -1)); return [q.filter((r) => leads(r, 'all')), q.filter((r) => !leads(r, 'all')), every ? [] : l.filter((r) => nil(r.all))] }
  const rest = (n) => (n ? `<button type="button" class="more" data-rest>${$t('再顯示其餘 {0} 檔', n)}</button>` : '')
  /** An industry or a theme: which stocks are leaders, and what each of the others still lacks. */
  const members = (l, every, of) => {
    const [yes, no, young] = split(l, every), far = yes.length && yes.length + no.length > 24, row = (hide) => (r) => `${line(r, hide)}${who(r, of)}${price(r)}<td class="n x1">${chg(r.w4, 1)}</td><td class="n">${nil(r.all) ? `— ${box(0, $t('上市未滿三個月，還沒有排名'))}` : `${r.all}% ${box(r.all >= 80 ? 1 : 0)}`}</td><td class="n">${pc(r.off, 1)} ${nil(r.off) ? box(0, $t('上市未滿一年，沒有 52 週高可以比')) : has(r, 1)}</td><td class="m">${has(r, 2)}</td><td class="m">${has(r, 4)}</td></tr>`
    const head = (t, hide) => `<tr class="gr${hide ? ' rest' : ''}"><td colspan="9">${t}</td></tr>`; App.order[of] = [...yes, ...no].filter((r) => !nil(r.c)).map((r) => r.s)
    return `<div class="tw"><table class="mini mem"><thead><tr><th>${$t('代號')}</th><th class="x1">${$t('公司')}</th>${PRICE}<th class="n x1">${$t('四週')}</th><th class="n" data-tip="${$t('過去三個月的漲幅，勝過多少比例的美股。80% 以上才符合')}">${$t('三個月<wbr>漲幅勝過')}</th><th class="n" data-tip="${$t('不超過 15% 才符合')}">${$t('離 52 週高')}</th><th class="m"><span class="x1">${$t('高於')} </span>${$t('{0} 日線', 21)}</th><th class="m"><span class="x1">${$t('高於')} </span>${$t('{0} 日線', 50)}</th></tr></thead><tbody>${yes.length ? head($t('<b>領先股 {0} 檔</b>，四個條件都符合', yes.length)) + yes.map(row()).join('') : ''}${no.length ? head(yes.length ? $t('<b>其餘 {0} 檔</b>，空心格是還沒達到的條件', no.length) : $t('<b>{0} 檔都還不是領先股</b>，空心格是還沒達到的條件', no.length), far) + no.map(row(far)).join('') : ''}</tbody></table></div>${far ? rest(no.length) : ''}${young.length ? `<p class="fine">${$t('另有 {0} 檔上市未滿三個月，不計算在內：{1}。', young.length, young.map((r) => $t('{0}（{1}）', r.s, firm(r))).join($t('、')))}</p>` : ''}`
  }
  const memberTip = (l, every) => { const [yes, no] = split(l, every); return [yes.length ? $t('領先股：{0}', some(yes, 14)) : $t('沒有領先股'), no.length && $t('其餘：{0}', some(no, 8))].filter(Boolean).join('\n') }
  /** A sector ETF: everything it holds, largest first. */
  const holdings = (l, etf, zh, day) => {
    const q = [...l].sort((a, b) => (b.wt ?? -1) - (a.wt ?? -1) || (b.cap ?? -1) - (a.cap ?? -1)), size = (r) => (day ? r.wt : r.cap), n = q.length > 18 ? 15 : q.length, of = `h-${etf}`; App.order[of] = q.filter((r) => !nil(r.c)).map((r) => r.s)
    return `<p class="lead2">${day ? $t('{0} 持有 {1} 檔，前五檔占 {2}%。比重截至 {3}，來自 State Street。', etf, q.filter((r) => !nil(r.wt)).length, num(q.slice(0, 5).reduce((a, r) => a + (r.wt ?? 0), 0), 0), ymd(day)) : $t('這一週沒有 {0} 的官方持股檔，改列標普 500 的 {1} 檔{2}股，按市值排。', etf, q.length, zh)} ${App.see(etf, 'sec', $t('看 {0} 的走勢圖', etf), 'link')}</p><div class="tw"><table class="mini mem"><thead><tr><th>${$t('代號')}</th><th class="x1">${$t('公司')}</th>${day ? `<th class="n">${$t('比重')}</th>` : `<th class="n" data-tip="${$t('按市值估算')}">${$t('占標普 500')}</th>`}${PRICE}<th class="n x1">${$t('四週')}</th><th class="n" data-tip="${$t('對標普 500 本週漲跌的貢獻，百分點')}">${$t('貢獻')}</th><th class="m"><span class="x1">${$t('高於')} </span>${$t('{0} 日線', 20)}</th><th class="m" data-tip="${$t('跟標普 500 和那斯達克 100 的成分股比。細分行業是跟全部美股比，所以有少數股票在兩邊的結果不同')}">${$t('領先股')}</th></tr></thead><tbody>${q.map((r, i) => `${line(r, i >= n)}${who(r, of)}<td class="n">${nil(size(r)) ? '—' : `${num(size(r), size(r) < 0.1 ? 2 : 1)}%`}</td>${price(r)}<td class="n x1">${chg(r.w4, 1)}</td><td class="n">${nil(r.pts) ? '—' : sg(r.pts, 3)}</td><td class="m">${r.m & 16 ? box(null, $t('上市太短，還沒有 20 日線')) : has(r, 8)}</td><td class="m">${nil(r.idx) ? box(null, $t('上市未滿三個月，不計算')) : box(leads(r, 'idx') ? 1 : 0, lacks(r, 'idx'))}</td></tr>`).join('')}</tbody></table></div>${rest(q.length - n)}<p class="fine">${$t('領先股那一欄的空心格，指著或點一下會說明差在哪裡。{0}', day ? '' : $t('名單用現在的板塊分類回推，後來離開指數的公司可能少列或歸錯板塊。'))}</p>`
  }
  T.rotation = (x) => {
    const { S, R } = x, set = App.ui('rset', 'spdr'), byDay = !!S.rrgd && App.ui('rby', x.carry ? 'd' : 'w') === 'd', own = new Map(byDay ? S.rrgd.s.map((p) => [p.s, p.p]) : []), pts = S.rrg.s.filter((p) => inG(p, set) && (!byDay || own.has(p.s))).map((p) => (byDay ? { ...p, p: own.get(p.s) } : p)), of = ([a, b]) => (a >= 100 ? (b >= 100 ? 'lead' : 'weak') : b >= 100 ? 'imp' : 'lag'), pick = App.ui('rpick', []).filter((s) => pts.some((p) => p.s === s)), et = new Map(S.etfs.map((e) => [e.s, e])), con = new Map(S.week.sectors.map((s) => [s.zh, s.c]))
    const now = (p) => (byDay ? of(p.p.at(-1)) : et.get(p.s)?.q), was = (p) => (byDay ? of(p.p.at(-6)) : et.get(p.s).q1) // five sessions ago, or last week
    const names = `<div class="picks">${['lead', 'imp', 'weak', 'lag'].map((q) => { const l = pts.filter((p) => now(p) === q); return l.length ? `<div><h3>${zh.quad[q]}</h3>${l.map((p) => `<button type="button" data-pick="${p.s}" aria-pressed="${pick.includes(p.s)}">${esc($n(p.n))}${was(p) && was(p) !== q ? `<small>${byDay ? $t('五天前{0}', zh.quad[was(p)]) : $t('上週{0}', zh.quad[was(p)])}</small>` : ''}</button>`).join('')}</div>` : '' }).join('')}<p class="fine">${byDay ? $t('點名字可以只看那幾個，尾巴會變成十天。') : $t('點名字可以只看那幾個，尾巴會變成八週。')}</p></div>`
    const K = x.K, all = K?.rows.map(stock) ?? [], by = new Map(all.map((r) => [r.s, r])), inInd = (r) => all.filter((q) => q.ind === K.ind.indexOf(r.g)), inSec = (r) => all.filter((q) => q.sec === K.sec.indexOf(r.etf)), inThm = (r) => (K.themes[r.g] ?? []).map((s) => by.get(s)).filter(Boolean), open = (get, body, tip) => (K ? { key: (r) => r.etf ?? r.g, body: (r) => body(get(r), r), tip: (r) => tip(get(r), r) } : undefined)
    const heavy = (l, r) => `${[...l].sort((a, b) => (b.wt ?? b.cap ?? -1) - (a.wt ?? a.cap ?? -1)).slice(0, 6).map((q) => `${q.s}${nil(q.wt) ? '' : ` ${num(q.wt, 1)}%`}`).join($t('、'))}${l.length > 6 ? $t('，共 {0} 檔', l.length) : ''}`
    const sectors = table({ id: 'sec', order: (r) => r.etf, inner: open(inSec, (l, r) => holdings(l, r.etf, $n(r.g), K.hold), heavy), sort: 3, rows: S.sectors.map((s) => ({ ...s, e: et.get(s.etf), c: con.get(s.g) })), cols: [
      { t: $t('板塊'), f: (r) => `<b>${$n(r.g)}</b> <span class="dimt">${r.etf}</span>`, v: (r) => $n(r.g), up: 1 }, { t: $t('輪動'), tip: $t('每週輪動圖上的位置'), f: (r) => quad(r.e?.q), v: (r) => ['lag', 'weak', 'imp', 'lead'].indexOf(r.e?.q) }, { t: $t('收市'), c: 'n', tip: $t('ETF 的收市價，點一下看走勢圖'), f: (r) => (nil(r.e?.c) ? '—' : App.see(r.etf, 'sec', num(r.e.c))), v: (r) => r.e?.c }, ...(x.carry ? [{ t: $t('一日'), c: 'n', f: (r) => chg(r.e?.d1), v: (r) => r.e?.d1 }] : []), { t: $t('一週'), c: 'n', f: (r) => chg(r.e?.wp), v: (r) => r.e?.wp }, { t: $t('四週'), c: 'n', tip: $t('含股息'), f: (r) => chg(r.e?.w4), v: (r) => r.e?.w4 }, { t: $t('貢獻'), c: 'n', tip: $t('對標普 500 本週漲跌的貢獻，百分點'), f: (r) => (nil(r.c) ? '—' : sg(r.c)), v: (r) => r.c }, { t: $t('站上 20 日線'), c: 'n', tip: $t('括號是上週'), f: (r) => `${num(r.p20, 0)}% <span class="dimt">${$t('（{0}）', num(r.p20w, 0))}</span>`, v: (r) => r.p20 }, { t: $t('領先股占比'), c: 'n', tip: $t('括號是四週前'), f: (r) => `<span data-tip="${$t('{0} 檔裡有 {1} 檔{2}', r.n, r.k, K && r.k ? $t('：{0}', some(inSec(r).filter((q) => leads(q, 'idx')).sort((a, b) => (b.wt ?? b.cap) - (a.wt ?? a.cap)), 14)) : '')}">${num(r.now, 0)}%</span> <span class="dimt">${$t('（{0}）', num(r.w4, 0))}</span>`, v: (r) => r.now }, { t: $t('短線分數'), c: 'n', f: (r) => score(r.e?.a[0]), v: (r) => r.e?.a[0] }, { t: $t('中線分數'), c: 'n', f: (r) => score(r.e?.b[0]), v: (r) => r.e?.b[0] }] })
    const map = (App.views.rrg ??= C.window('rrg')); if (map.of !== `${x.w}|${set}|${byDay}`) Object.assign(map.home(), { of: `${x.w}|${set}|${byDay}` })
    return `${sec($t('板塊輪動圖'), byDay ? $t('每天一點，和 SPY 比較，尾巴是最近六天。通常順時針轉：改善、領先、轉弱、落後。') : $t('每週一點，和 SPY 比較，尾巴是最近五週。通常順時針轉：改善、領先、轉弱、落後。'), (byDay ? '' : note(R?.notes?.rotation)) + `<div class="rr"><div><div class="legend"><span class="hint"><span class="byhand">${$t('兩指可以縮放和移動')}</span><span class="bymouse">${$t('拖動可以移動。點一下圖再捲動，可以縮放。連點兩下還原')}</span></span></div>${C.rrg({ pts: pts.map((p) => ({ ...p, n: $n(p.n) })), dates: byDay ? S.rrgd.d : S.rrg.d, pick, h: 500, label: $t('輪動圖'), view: map, daily: byDay, tail: byDay ? 6 : 5 })}</div>${names}</div>`, `<div class="segs">${S.rrgd ? seg('rby', [['w', $t('每週')], ['d', $t('每日')]], byDay ? 'd' : 'w') : ''}${seg('rset', [['spdr', $t('11 個板塊')], ['style', $t('風格')], ['broad', $t('大盤指數')]], set)}</div>`)}
      ${sec($t('11 個板塊'), K ? $t('點板塊名稱看持股，再點一檔看走勢圖。點收市價看 ETF 自己的走勢圖。') : '', sectors)}
      ${sec($t('細分行業'), $t('每格是一週，顏色愈深，行業裡的領先股占比愈高。連續幾週都深，才算真的有資金在。{0}', K ? $t('點行業名稱看股票，再點一檔看走勢圖。') : ''), block('ind', () => {
        const f = App.ui('indf', 'all'), keep = { all: () => true, hold: (r) => r.h.filter((v) => v >= 20).length >= 6, up: (r) => r.now - r.w4 >= 10, down: (r) => r.w4 - r.now >= 10 }[f], rows = S.industries.filter(keep)
        return `<div class="tools">${seg('indf', [['all', $t('全部 {0}', S.industries.length)], ['hold', $t('近 8 週有 6 週強')], ['up', $t('比四週前強')], ['down', $t('比四週前弱')]], f, 'ind')}</div>${rows.length ? table({ id: 'ind', inner: open(inInd, (l, r) => members(l, false, `i-${K.ind.indexOf(r.g)}`), (l) => memberTip(l)), live: 'ind', sort: 2, limit: 18, unit: $t('個'), rows, cols: [
          { t: $t('行業'), f: (r) => App.both(r.g), v: (r) => $n(r.g), up: 1 }, { t: $t('領先股'), c: 'n', f: (r) => (K ? `<span data-tip="${esc(memberTip(inInd(r)))}">${$t('{0}／{1}', r.k, r.n)}</span>` : $t('{0}／{1}', r.k, r.n)), v: (r) => r.k }, { t: $t('占比'), c: 'n', f: (r) => `${num(r.now, 0)}%`, v: (r) => r.now }, { t: $t('近 8 週'), f: (r) => strip(r.h, null, $n(r.g)), v: (r) => r.h.reduce((a, b) => a + (b ?? 0), 0) }, { t: $t('比四週前'), c: 'n', tip: $t('占比相差幾個百分點'), f: (r) => sg(r.now - r.w4, 0), v: (r) => r.now - r.w4 }, { t: $t('站上 50 日線'), c: 'n', f: (r) => `${num(r.p50, 0)}%`, v: (r) => r.p50 }, { t: $t('一週對大盤'), c: 'n', tip: $t('等權重平均，減去全部股票的平均'), f: (r) => chg(r.rel1, 1), v: (r) => r.rel1 }, { t: $t('四週對大盤'), c: 'n', f: (r) => chg(r.rel4, 1), v: (r) => r.rel4 }] }) : none($t('這一週沒有符合的行業。'))}`
      }))}
      ${sec($t('主題'), $t('{0}名單可以在 scripts/config.json 改。', K ? $t('點主題名稱看成員，再點一檔看走勢圖。') : ''), table({ id: 'thm', inner: open(inThm, (l, r) => members(l, true, `t-${S.themes.indexOf(r)}`), (l) => memberTip(l, true)), rows: S.themes, cols: [
        { t: $t('主題'), f: (t) => App.both(t.g) }, { t: $t('領先股'), c: 'n', f: (t) => (K ? `<span data-tip="${esc(memberTip(inThm(t), true))}">${$t('{0}／{1}', t.k, t.n)}</span>` : $t('{0}／{1}', t.k, t.n)) }, { t: $t('上週'), c: 'n', f: (t) => t.k1 }, { t: $t('四週前'), c: 'n', f: (t) => t.k4 }, { t: $t('一週對 SPY'), c: 'n', f: (t) => chg(t.rel1, 1) }, { t: $t('四週對 SPY'), c: 'n', f: (t) => chg(t.rel4, 1) }, { t: $t('哪幾檔'), c: 'who', f: (t) => t.who.join(' ') || `<span class="dimt">${$t('沒有')}</span>` }] }))}
      ${sec($t('ETF 強弱分數'), $t('短線看 8、16、32 個交易日，中線看 40、80、160 日，近的一段占一半。含股息。點一檔可以看走勢圖。'), block('etf', () => {
        const g = App.ui('eg', 'industry'), rows = S.etfs.filter((e) => inG(e, g)); return `<div class="tools">${seg('eg', GROUPS, g, 'etf')}</div>${table({ id: 'etf', live: 'etf', card: (r) => r.s, sort: x.carry ? 5 : 4, limit: 20, rows, mark: (r) => r.s === 'SPY', cols: [
          { t: 'ETF', f: (r) => `<b>${esc($n(r.n))}</b> <span class="dimt">${r.s}</span>`, v: (r) => $n(r.n), up: 1 }, { t: $t('收市'), c: 'n', f: (r) => num(r.c), v: (r) => r.c }, ...(x.carry ? [{ t: $t('一日'), c: 'n', f: (r) => chg(r.d1, 1), v: (r) => r.d1 }] : []), { t: $t('一週'), c: 'n', f: (r) => chg(r.w, 1), v: (r) => r.w }, { t: $t('四週'), c: 'n', f: (r) => chg(r.w4, 1), v: (r) => r.w4 }, { t: $t('短線，本週'), c: 'n', f: (r) => score(r.a[0]), v: (r) => r.a[0] }, ...[1, 2, 3, 4].map((i) => ({ t: $t('{0} 週前', i), c: 'n x2', f: (r) => score(r.a[i]), v: (r) => r.a[i] })), { t: $t('中線，本週'), c: 'n', f: (r) => score(r.b[0]), v: (r) => r.b[0] }, { t: $t('四週前'), c: 'n x2', f: (r) => score(r.b[4]), v: (r) => r.b[4] }, { t: $t('輪動'), f: (r) => quad(r.q), v: (r) => ['lag', 'weak', 'imp', 'lead'].indexOf(r.q) }] })}`
      }) + (S.late.length ? `<p class="fine">${$t('{0} 在 {1} 沒有新價，分數用前一個價計算，或者沒有列出。', S.late.join($t('、')), md(S.asof))}</p>` : '') + `<p class="fine">${$t('強的之後不會特別跑贏：2015 至 2026 年，每週買分數最高的 3 個板塊、放空最低的 3 個，之後 20 日平均 −0.11%（95% 區間 −0.47 至 +0.32）。這些表用來看資金在哪裡，不能單獨當買賣訊號。')}</p>`)}`
  }

  // ---- 領先股 ------------------------------------------------------------------------------------------------------------
  const PRE = { all: [$t('全部'), () => true], top: [$t('三段都強'), (r) => r.rs1 >= 93 && r.rs3 >= 93 && (r.rs6 ?? 0) >= 93 && r.adr >= 2.5], day: [$t('今天新入'), (r) => r.nd === 1], fresh: [$t('本週新入'), (r) => r.wks === 1], stay: [$t('連續 8 週以上'), (r) => r.wks >= 8], tight: [$t('均線密集'), (r) => Plan.ready.tight(r.av)], back: [$t('回到均線'), (r) => Plan.ready.back(r.av)], firm: [$t('比大盤抗跌'), (r, S) => r.dd > S.spyDd], grow: [$t('營收年增 25% 以上'), (r) => (r.rev ?? -1) >= 25], spx: [$t('標普 500 成分股'), (r) => r.sp] }
  T.leaders = (x) => {
    const { S, R, toc } = x, fo = R?.focus ?? [], by = new Map(S.stocks.map((r) => [r.s, r])); App.order.fo = fo.map((f) => f.s).filter((s) => by.has(s))
    return `${sec($t('{0} 檔領先股', S.stocks.length), $t('本週新入 {0} 檔，跌出 {1} 檔。條件：三個月漲幅排在前 20%，離 52 週高不超過 15%，高於 21 日 EMA 和 50 日線。', S.fresh, S.gone.length), note(R?.notes?.leaders))}
      ${fo.length ? sec(x.carry ? $t('{0} 的週報挑的幾檔', md(x.carry)) : $t('這一週值得看的幾檔'), $t('為什麼強，以及會出錯的地方。這是研究起點，不是買進建議。'), `<div class="focus${fo.length % 3 ? ' pair' : ''}">${fo.map((f) => { const r = by.get(f.s); return `<article${r ? ' class="has"' : ''}><h3>${esc(f.s)} <span>${esc(r?.n ?? '')}</span>${r ? `<button type="button" class="link" data-card="${esc(f.s)}" data-of="fo">${$t('放大看圖')}</button>` : ''}</h3>${r ? `<p class="dimt">${$t('{0}，本週 {1}，{2}', esc(App.duo(r.i)), pc(r.w, 1), r.wks === 1 ? $t('本週新入名單') : $t('連續 {0} 週在名單', r.wks))}</p>` : x.carry ? `<p class="dimt">${$t('已經不在領先股名單。')}</p>` : ''}${r ? block(`fo-${f.s}`, () => { const rows = kept(x, f.s); if (!rows) return ''; const pl = planOf(x, f.s, rows), e = reports(x, f.s); return `<p>${$t('<b>買點</b>　{0}', stance(pl, pl.now(), S.asof) + (e ? App.gap + (e.soon ? $t('{0} 公布財報（預計），通常等公布後才買。', md(e.d)) : $t('下次財報 {0}（預計）。', md(e.d))) : ''))}</p>` }) : ''}<p>${txt(f.why)}</p><p>${$t('<b>風險</b>　{0}', txt(f.risk))}</p>${srcs(f.src)}</article>` }).join('')}</div>`) : ''}
      ${sec($t('名單'), $t('點一檔可以放大，看走勢圖和詳細數字。'), block('led', () => {
        const f = App.ui('ledf', 'all') === 'day' && !x.carry ? 'all' : App.ui('ledf', 'all'), g = App.ui('ledg', ''), q = App.ui('ledq', '').trim().toUpperCase(), rows = S.stocks.filter((r) => PRE[f][1](r, S) && (!g || r.i === g) && (!q || r.s.startsWith(q) || r.n.toUpperCase().includes(q))), cnt = new Map(); for (const r of S.stocks.filter((r) => PRE[f][1](r, S))) cnt.set(r.i, (cnt.get(r.i) ?? 0) + 1)
        const inds = [...cnt].sort((a, b) => b[1] - a[1])
        return `<div class="tools">${seg('ledf', Object.entries(PRE).filter(([k]) => k !== 'day' || x.carry).map(([k, [t]]) => [k, t]), f, 'led')}</div><div class="tools"><label>${$t('行業')} <select data-ui="ledg" data-live-of="led"><option value="">${$t('全部')}</option>${inds.map(([i, n]) => `<option value="${esc(i)}"${i === g ? ' selected' : ''}>${$t('{0}：{1}', esc(App.duo(i)), n)}</option>`).join('')}</select></label><label>${$t('搜尋')} <input type="search" data-ui="ledq" data-live-of="led" value="${esc(App.ui('ledq', ''))}" placeholder="${$t('代號或公司名')}"></label><button type="button" class="link" data-copy="${rows.map((r) => r.s).join(',')}">${$t('複製 {0} 個代號', rows.length)}</button></div>
        ${rows.length ? table({ id: 'led', live: 'led', sort: x.carry ? 6 : 5, limit: 40, rows, card: (r) => r.s, cols: [
          { t: $t('代號'), f: (r) => `<b>${r.s}</b>`, v: (r) => r.s, up: 1 }, { t: $t('公司'), c: 'nm', f: (r) => esc(r.n) }, { t: $t('行業'), f: (r) => `<span${App.lang === 'zh' && toc.en?.[r.i] ? ` data-tip="${esc(toc.en[r.i])}"` : ''}>${esc($n(r.i))}</span>`, v: (r) => $n(r.i), up: 1 }, { t: $t('收市'), c: 'n', f: (r) => num(r.c), v: (r) => r.c }, ...(x.carry ? [{ t: $t('一日'), c: 'n', f: (r) => chg(r.d1, 1), v: (r) => r.d1 }] : []), { t: $t('一週'), c: 'n', f: (r) => chg(r.w, 1), v: (r) => r.w }, { t: 'RS', c: 'n', tip: $t('一、三、六個月漲幅在全部美股的百分位，三個平均'), f: (r) => `<b>${Math.floor(r.rs)}</b>`, v: (r) => r.rs }, { t: $t('1／3／6 月'), c: 'n x1', f: (r) => $t('{0}／{1}／{2}', r.rs1, r.rs3, r.rs6 ?? '—'), v: (r) => r.rs1 }, { t: $t('離高'), c: 'n', tip: $t('離 52 週高'), f: (r) => pc(r.off, 1), v: (r) => r.off }, { t: $t('均線相距'), c: 'n x1', up: 1, tip: $t('10、20、50 日線最高和最低相差幾個日波幅。1 以內是均線密集'), f: (r) => (r.av?.[3] ? `<b>${num(r.av[0], 1)}</b>` : num(r.av?.[0], 1)), v: (r) => r.av?.[0] }, { t: $t('三月最深回檔'), c: 'n x1', tip: $t('同期 SPY 是 {0}', pc(S.spyDd, 1)), f: (r) => pc(r.dd, 0), v: (r) => r.dd }, { t: $t('日波幅'), c: 'n x1', tip: $t('20 日平均的高低差'), f: (r) => (r.adr < 1 ? `<span class="dimt" data-tip="${$t('波動這麼小，多數是已經有人出價收購')}">${num(r.adr, 1)}% ⓘ</span>` : `${num(r.adr, 1)}%`), v: (r) => r.adr }, { t: $t('成交額'), c: 'n x1', tip: $t('三個月日均，百萬美元'), f: (r) => num(r.dv, 0), v: (r) => r.dv }, { t: $t('連續'), c: 'n', tip: $t('連續幾週在名單上，最多數到 26'), f: (r) => (r.wks === 1 ? `<span class="chip add">${$t('新')}</span>` : $t('{0} 週', r.wks)), v: (r) => r.wks }, { t: $t('營收年增'), c: 'n', tip: $t('最近一季對去年同季'), f: (r) => (nil(r.rev) ? '—' : `<span data-tip="${$t('{0} 止的一季', r.q)}">${sg(r.rev, 0)}%</span>`), v: (r) => r.rev }] }) : none($t('沒有符合的股票。換一個條件試試。'))}`
      }))}
      ${S.gone.length ? sec($t('本週跌出名單'), $t('按一週跌幅排。點一檔可以看走勢圖，和它現在差哪些條件。'), `<p class="gone">${(App.order.gone = S.gone.map((r) => r.s), S.gone).map((r) => App.see(r.s, 'gone', `<b>${r.s}</b> ${num(r.c)} ${chg(r.w, 1)}`, 'nm3', ` data-tip="${esc($t('{0}，{1}', r.n, $n(r.i)))}"`)).join('')}</p>`) : ''}`
  }

  /** How a symbol stands with the rules, in a line. etf: said of a fund. */
  const stance = ({ look: k, own, close }, p, day, etf) => {
    if (!k) return $t('上市不到 50 天，還沒有 50 日線，算不出計劃。')
    if (k.quiet) return etf ? $t('平均每天只波動 {0}%，不適合這套買法。', num(100 * k.range, 1)) : $t('平均每天只波動 {0}%，多數是已經有人出價收購，不適合這套買法。', num(100 * k.range, 1))
    if (p?.kind === 'turn') return p.line ? $t('{0} 出現買點：盤中跌到 {1} 日線，收市又站回上面。', md(day), p.line) : $t('{0} 出現買點：盤中跌進均線這一帶，收市又站回上面。', md(day))
    const under = k.tight ? '' : close < k.low ? $t('收市在 10、20、50 日線下面') : close <= k.m[2] ? $t('收市還在 50 日線（{0}）下面', num(k.m[2])) : ''; if (under) return own ? $t('照回檔的規則還不是買點：{0}。', under) : $t('沒有買點：{0}。等它站回去再看。', under)
    return k.tight ? $t('均線密集：10、20、50 日線擠在 {0} 至 {1} 之間。', num(k.low), num(k.high)) : k.back ? $t('已經回到均線旁邊。') : $t('離下方最近的均線還有 {0}%，等它跌回來，不要追。', num(-away(k.near, close), 1))
  }

  /** The trade plan under a close-up's chart: which of the rules it meets, its prices, and what to do. rank: of its three months among all stocks; an ETF has none. */
  const planBox = (x, s, pl, rank, etf) => {
    const { look: k, held: h, close, slip } = pl, p = pl.now(), e = etf ? undefined : reports(x, s), mine = Object.keys(p?.mine ?? {}).length > 0, can = (q) => k && Plan.rule(k, q), line = can(App.ui('line', 0)) ? App.ui('line', 0) : 0
    const has = (ok, t, tip) => `<span data-tip="${esc(tip)}">${box(ok ? 1 : 0)}${t}</span>`, ranges = (v) => num(v, 1)
    const rules = !k ? '' : `<div class="rules">${etf ? '' : has(rank >= 80, $t('強勢'), nil(rank) ? $t('上市未滿三個月，還沒有排名') : $t('三個月漲幅勝過 {0}% 的美股，80% 以上才符合', rank))}${has(k.order, $t('均線排好'), $t('10 日線高於 20 日線，20 日線高於 50 日線'))}${has(k.tight, $t('均線密集'), k.gap <= Plan.TIGHT && !k.tight ? $t('三條均線靠得很近，但收市在它們下面') : $t('10、20、50 日線相距 {0} 個日波幅，1 個以內才符合', ranges(k.gap)))}${has(k.back, $t('回到均線'), nil(k.off) ? $t('收市在三條均線下面') : $t('收市比下方最近的均線高 {0} 個日波幅，0.5 個以內才符合', ranges(k.off)))}${has(k.range >= 0.05, $t('日波幅 5% 以上'), $t('20 日平均 {0}%', num(100 * k.range, 1)))}${e === undefined ? '' : has(!e?.soon, $t('一週內沒有財報'), e ? $t('Nasdaq 日曆預計 {0} 公布', ymd(e.d)) : $t('Nasdaq 日曆到 {0} 為止沒有這一檔', md(x.S.earn.to)))}</div>`
    // one line on how it stands, then what each price stands for
    const says = { add: h?.add ? '' : $t('週報說加碼。'), hold: h?.add ? '' : $t('週報說持有，沒有加碼線。'), trim: $t('週報說減碼，不是買點。'), watch: $t('週報說觀望，先不買。') }[h?.kind] ?? ''
    const day = x.S.asof, state = [h?.kind === 'trim' && p?.kind !== 'turn' ? '' : stance(pl, p, day, etf), e?.soon ? $t('{0} 公布財報（預計），通常等公布後才買。', md(e.d)) : ''].filter(Boolean).join(App.gap)
    const old = mine && pl.since !== x.w ? $t('有 {0} 那一週改過的數字。', ymd(pl.since)) : '', risk = App.ui('risk', 0), n = p && risk ? Math.floor(risk / p.r + 1e-9) : 0, ratio = (v) => $t('{0}（{1}R）', pc(away(v, p.buy), 1), num((v - p.buy) / p.r, 1).replace(/\.0$/, ''))
    const why = !p ? {} : { buy: { turn: $t('當天收市價。之後才買的，不要高過它太多。'), tight: p.buy >= close ? $t('就在均線這一帶，當天站得住就可以買。') : $t('跌進均線這一帶，當天又站回去才買。'), back: $t('等它跌到 {0} 日線，當天又站回去才買，不要掛單。', p.line), report: p.buy === h?.add ? $t('週報的加碼線，站上才買。') : $t('先用收市價，可以改成你的成本。') }[p.kind], sl: p.sl === h?.stop ? $t('週報的失效線，跌破就走。') : p.kind === 'turn' ? $t('當天低點，跌破就走。') : p.kind === 'tight' ? (p.sl < k.low ? $t('放在三條均線下面，跌穿就是看錯。') : $t('最多虧 5%，所以放在最低那條均線上面。')) : $t('買到那天改用當天低點。低點比這裡更遠，就不買。'), t1: $t('賣三分之一，停損移到買入價。'), t2: $t('再賣三分之一，其餘等收市跌破 10 日線。') }
    const field = (q, t, note) => { const bad = slip?.k === q; return `<label class="${q}"><span>${t}</span><input type="text" inputmode="decimal" autocomplete="off" data-price="${q}" value="${bad ? esc(slip.v) : p[q].toFixed(2)}"${bad ? ' aria-invalid="true"' : p.mine[q] ? ' class="own"' : ''}><b>${bad ? slip.t : note()}</b><small>${bad ? '' : phrases(p.mine[q] ? $t('你填的數字。') : why[q] ?? '')}</small></label>` }
    return `<div class="plan"><div class="ph0"><h3>${$t('交易計劃')}</h3>${p ? `<div class="pick"><span>${$t('買在')}</span><div class="seg" role="group">${[0, ...Plan.LINES].map((q) => `<button type="button" data-line="${q}" aria-pressed="${p.kind !== 'mine' && q === line}"${q && !can(q) ? ' disabled' : ''}>${q ? $t('{0} 日線', q) : pl.own ? $t('週報') : $t('自動')}</button>`).join('')}</div></div>` : ''}${rules}</div>
      <p class="st">${[says, state, old].filter(Boolean).join(App.gap)}${mine ? `<button type="button" class="link" data-unplan>${$t('還原')}</button>` : p ? '' : `<button type="button" class="link" data-mine>${$t('自己填')}</button>`}</p>
      ${p ? `<div class="pf">${field('buy', $t('買入'), () => (Math.abs(away(p.buy, close)) < 0.05 ? $t('收市價') : $t('比收市價 {0}', pc(away(p.buy, close), 1))))}${field('sl', $t('停損 (SL)'), () => pc(away(p.sl, p.buy), 1))}${field('t1', $t('停利 1 (TP1)'), () => ratio(p.t1))}${field('t2', $t('停利 2 (TP2)'), () => ratio(p.t2))}<label class="risk"><span>${$t('最多虧（美元）')}</span><input type="text" inputmode="decimal" autocomplete="off" data-risk value="${risk || ''}"><b>${risk ? (n ? $t('買 {0} 股，約 {1} 美元', num(n, 0), num(n * p.buy, 0)) : $t('一股都不夠')) : ''}</b><small>${phrases($t('填了會算股數。'))}</small></label></div>` : ''}
      <p class="fine">${$t('只在回檔時買，不追突破。用十一年日線機械照做，平均大致不賺不賠，均線密集和波幅大的稍好。R 是買入價到停損的距離。計劃是先定好虧多少，不是投資建議。')}</p></div>`
  }

  /**
   * One symbol up close: a large chart to move through, and what the lists know about it. A leader has more to tell than another stock or an ETF.
   * at: its place in the list it was opened from, [number, of how many]. App.tall: the height of the chart when it has the whole window, or 0. App.plan: the trade plan on screen, for the buttons, the fields and the chart (see planOf).
   */
  App.card = (x, s, at) => {
    const { S, R } = x, r = S.stocks.find((q) => q.s === s), e = !r && S.etfs.find((q) => q.s === s), K = x.now.stocks, k = !e && K?.rows.find((q) => q[0] === s), m = k && stock(k), out = S.gone.find((q) => q.s === s), f = R?.focus?.find((q) => q.s === s)
    const planned = App.ui('plan', true) && s !== 'DXY', H = App.tall || (innerWidth < 760 ? 330 : Math.round(Math.max(300, Math.min(560, innerHeight - (planned ? 430 : f ? 545 : r || e ? 455 : 525))))), wait = App.waiting(s), index = !!WEEKLY.daily?.[s], c = wait ? null : daily(x, s, 'card', { H, direct: true, plan: true, ...(index ? { lv: levels(x, s), side: 212, tags: false } : {}) }), rows = shelf(x, s), last = c?.rows.at(-1)[4] ?? r?.c ?? e?.c ?? m?.c, name = r?.n ?? (e ? $n(e.n) : WEEKLY.company?.[s] ?? out?.n ?? ''), week = r?.w ?? (e ? e.wp ?? e.w : m?.w)
    const group = r?.i ?? (m?.ind >= 0 ? K.ind[m.ind] : out?.i), ind = S.industries.find((q) => q.g === group), sector = r?.g ?? S.sectors.find((q) => q.etf === K?.sec[m?.sec])?.g, traits = rows?.length > 62 ? Volume.traits(rows) : null
    const ago = (n, rank) => { const b = c?.rows.at(-1 - n)?.[4]; return `${b ? chg(Math.round(1000 * (last / b - 1)) / 10, 1) : '—'}${nil(rank) ? '' : ` <small>${$t('勝過 {0}%', rank)}</small>`}` }, off = (v) => `${num(v)} <small>${sg(100 * (last / v - 1), 1)}%</small>`, beat = $t('後面是這段時間的漲幅，勝過多少比例的美股')
    const list = (t, l) => `<div><h3>${t}</h3><dl>${l.filter(Boolean).map(([a, b, tip]) => `<div${tip ? ` data-tip="${esc(tip)}"` : ''}><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div>`
    // a stock that does not lead: how many of the four conditions it meets, and what is missing
    const met = m && !r ? [m.all >= 80, m.m & 1, m.m & 2, m.m & 4].filter(Boolean).length : null
    // SPY and a few others stand in most groups of ETFs, only to compare with
    const kinds = e ? GROUPS.filter(([g]) => inG(e, g)).map((g) => g[1]) : [], about = e ? [s !== 'DXY' && 'ETF', ...(kinds.length > 3 ? [] : kinds)] : [group && esc(App.duo(group)), sector && $n(sector), (r ? r.sp : m?.sec >= 0) && $t('在標普 500 內')]
    App.plan = c?.pl ?? null; const worst = (v) => `${pc(v, 0)} <small>SPY ${pc(S.spyDd, 0)}</small>`, range = (v) => [$t('日波幅'), `${num(v, 1)}%`, $t('20 日平均的高低差')], money = (v) => [$t('日均成交額'), $t('{0} 百萬美元', num(v, 0)), $t('三個月平均')]
    const due = e || !x.S.earn ? null : [$t('下次財報'), reported(x, s)]
    const rest = r ? [due, [$t('連續在名單'), r.wks === 1 ? $t('本週新入') : $t('{0} 週', r.wks)], ind && [$t('同行業領先股'), $t('{0}／{1}', ind.k, ind.n)], [$t('營收年增'), nil(r.rev) ? '—' : `${sg(r.rev, 0)}%`, nil(r.rev) ? '' : $t('{0} 止的一季', r.q)], [$t('三月最深回檔'), worst(r.dd)], range(r.adr), money(r.dv)]
      : [...(e ? [e.q && [$t('輪動'), quad(e.q)], [$t('短線分數'), sg(e.a[0], 1)], [$t('中線分數'), sg(e.b[0], 1)]] : [due, ind && [$t('同行業領先股'), $t('{0}／{1}', ind.k, ind.n)], !nil(m?.cap) && [$t('占標普 500'), `${num(m.cap)}%`, $t('按市值估算')], !nil(m?.wt) && [$t('占 {0}', K.sec[m.sec]), `${num(m.wt)}%`], !nil(m?.pts) && [$t('本週貢獻'), sg(m.pts, 3), $t('對標普 500 本週漲跌的貢獻，百分點')]]), traits && [$t('三月最深回檔'), worst(traits.dd)], traits && range(traits.adr), traits?.dv > 0 && money(traits.dv)]
    return `<header><h2>${esc(s)} <span>${esc(name)}</span></h2><p class="dimt"><span class="nm2">${esc(name)}</span>${about.filter(Boolean).join($t('，'))}</p><p class="px"><b>${num(last)}</b> ${chg(week, 1)}</p>
        <div class="step"><button type="button" data-step="-1" aria-label="${$t('上一檔')}" ${at[0] > 1 ? '' : 'disabled'}>‹</button><span>${$t('{0}／{1}', ...at)}</span><button type="button" data-step="1" aria-label="${$t('下一檔')}" ${at[0] < at[1] ? '' : 'disabled'}>›</button><button type="button" data-step="0">${$t('關閉')}</button></div></header>
      <div class="cardin">${c ? `<div class="tools day">${spans(c.v, 'span2')}<div class="seg zoomb"><button type="button" data-tall>${App.tall ? $t('退出全螢幕') : $t('全螢幕')}</button></div></div>${c.legend}` : ''}${c?.html ?? (wait ? `<p class="none" style="min-height:${H + 34}px">${$t('走勢圖載入中')}</p>` : none($t('這一週沒有這一檔的走勢圖數據。')))}
      ${App.plan && planned ? block('cardP', () => planBox(x, s, c.pl, r?.rs3 ?? m?.all, !!e)) : ''}
      ${f ? `<div class="why2"><p>${txt(f.why)}</p><p>${$t('<b>風險</b>　{0}', txt(f.risk))}</p></div>` : met === null ? '' : `<div class="why2"><p>${$t('<b>領先股條件符合 {0}／4</b>　{1}', met, met < 4 ? $t('還差：{0}。', lacks(m, 'all')) : '')}</p></div>`}
      <div class="nums">${list($t('漲跌'), [[$t('一週'), chg(week, 1) + (e && pc(e.w, 1) !== pc(week, 1) ? ` <small>${$t('含股息 {0}', pc(e.w, 1))}</small>` : '')], [$t('一個月'), ago(21, r?.rs1), r && beat], [$t('三個月'), ago(63, r?.rs3 ?? m?.all), nil(r?.rs3 ?? m?.all) ? '' : beat], [$t('六個月'), ago(126, r?.rs6), r && beat], [$t('離 52 週高'), pc((r ?? e ?? m)?.off, 1)]])}
        ${c ? list($t('均線'), c.lines.map((l) => [`<i style="background:${l.c}"></i>${l.n}`, off((l.week ?? l.v).at(-1)), $t('後面是收市價離它多遠')])) : ''}
        ${c?.now() ? block('cardT', () => { const p = c.now(); return p ? list(`${$t('成交量分布')}${rough(p)}`, [[$t('圖上範圍'), period(c.seen(), x.w)], ...['VAH', 'POC', 'VAL'].map((t, i) => [t, off(p.va[2 - i]), $t('後面是收市價離它多遠')]), [$t('收市'), where(last)(p.va)]]) : '' }) : ''}
        ${list($t('其他'), rest)}</div></div>`
  }

  // ---- 宏觀 ----------------------------------------------------------------------------------------------------------------
  const RW = [['52', $t('一年')], ['156', $t('三年')], ['522', $t('十年')]]
  // t: title, how: how to read it, k: weekly series, ma: averages in weeks, d: decimals, u: unit, m: scale, ref: a line worth marking
  const MON = [
    ['credit', $t('信用與資金'), [
      { t: $t('高收益債利差'), how: $t('低評級公司債比公債多付的利率。拉高代表信用轉緊。'), k: 'hy', u: '%' },
      { t: $t('投資級債利差'), how: $t('好公司多付的利率。平時很穩，一動就要留意。'), k: 'ig', u: '%' },
      { t: $t('新興市場低評級債利差'), how: $t('B 級以下的新興市場公司。反映美元資金緊不緊。'), k: 'em', u: '%' },
      { t: $t('商業票據減聯邦基金利率'), how: $t('大公司借三個月的錢，比政策利率貴多少。每月一點，突然拉高代表短期資金緊張。'), k: 'cp' },
      { t: $t('Fed 資產負債表（兆美元）'), how: $t('往上是放水，往下是縮表。'), k: 'walcl', m: 1e-3 },
      { t: $t('美元指數'), how: $t('美元強，海外營收和商品通常受壓。'), k: 'dxy', ma: [40], d: 1 },
    ]],
    ['rates', $t('利率與通膨預期'), [
      { t: $t('10 年減 2 年'), how: $t('低於零是倒掛。倒掛後快速轉正，過去多出現在景氣轉弱前後。'), k: 'curve', ref: [{ v: 0, n: '' }] },
      { t: $t('10 年期實質利率'), how: $t('扣掉通膨預期後的利率。愈高，黃金和高估值股票愈吃力。'), k: 'real10', u: '%' },
      { t: $t('10 年期通膨預期'), how: $t('債市隱含的未來十年平均通膨。'), k: 'be10', u: '%' },
      { t: $t('5 年期通膨預期'), how: $t('同上，未來五年。'), k: 'be5', u: '%' },
      { t: $t('通膨預期 ETF（RINF）'), how: $t('10 週平均在 30 週平均之上，代表通膨預期在升溫。'), k: 'rinf', ma: [10, 30] },
      { t: $t('長債對商品'), how: $t('TLT 除以 DBC。往上是怕衰退，往下是怕通膨。'), k: 'bondcom', ma: [52] },
    ]],
    ['risk', $t('風險胃納'), [
      { t: $t('高波動股對低波動股'), how: $t('SPHB 除以 SPLV。往上是願意冒險，跌穿一年平均要小心。'), k: 'beta', ma: [52] },
      { t: $t('市值加權對等權重'), how: $t('標普 500 除以 RSP。往上代表漲勢集中在大型股。'), k: 'conc', ma: [52] },
      { t: $t('故事股對績優股'), how: $t('ARKK 和 IPO 對 QUAL 和 VYM。往上是市場願意買夢想，往下是要看財報。'), k: 'story', ma: [10, 40], d: 3 },
      { t: $t('VIX 對三個月 VIX'), how: $t('高於 1 代表眼前比之後更恐慌。'), k: 'vixr', ref: [{ v: 1, n: '1' }] },
    ]],
  ]
  const monitor = (x, n) => ({ t, how, k, ma = [], d = 2, u = '', m = 1, ref }) => {
    const { L } = x; let dates, v, avg = []
    if (k === 'cp') { const e = L.cp?.m.findLastIndex((q) => q <= x.S.asof.slice(0, 7)) ?? -1; if (e < 6) return ''; const a = Math.max(0, e + 1 - Math.round(n / 4.345)); dates = L.cp.m.slice(a, e + 1).map((q) => q + '-01'); v = L.cp.v.slice(a, e + 1) } else {
      const full = k === 'vixr' ? L.v.vix.map((q, i) => (q && L.v.vix3m[i] ? q / L.v.vix3m[i] : null)) : (L.v[k] ?? []).map((q) => (nil(q) ? null : q * m)), first = full.findIndex((q) => !nil(q)); if (first < 0) return ''
      const a = Math.max(first, x.li + 1 - n), cut = (q) => q.slice(a, x.li + 1); dates = cut(L.w); v = cut(full); avg = ma.map((w, i) => ({ n: $t('{0} 週平均', w), v: cut(C.sma(full, w)), c: [S2, S3][i], w: 1.5 }))
    }
    const now = v.findLast((q) => !nil(q)); if (nil(now)) return ''
    return `<figure><figcaption><h3>${t}</h3><p>${how}</p></figcaption>${C.line({ x: dates, h: 168, right: 48, left: 34, label: $t('{0}，現在 {1}{2}', t, num(now, d), u), date: k === 'cp' ? (q) => $t('{0} 年 {1} 月', q.slice(0, 4), +q.slice(5, 7)) : ymd, panels: [{ ref, fmt: (q) => num(q, d) + u, s: [{ n: t, v, c: S1 }, ...avg] }] })}${avg.length ? `<div class="legend">${avg.map((q) => `<span><i style="background:${q.c}"></i>${q.n}</span>`).join('')}</div>` : ''}</figure>`
  }
  const range = (r) => `${num(+r / 100, 2)}–${num((+r + 25) / 100, 2)}`
  const fed = (x) => {
    const F = x.L?.fed ?? [], at = (w) => F.find((q) => q.w === w), now = at(x.w); if (!now) return none($t('沒有這一週的聯邦基金期貨價格。這組數據由 2026 年 10 月底開始存。'))
    const ago = (k) => { const w = x.L.w[x.li - k]; return w ? at(w) : null }, one = ago(1), four = ago(4), next = now.m[0][0], pick = (f) => f?.m.find((q) => q[0] === next)?.[1], sets = [[$t('現在'), pick(now)], [$t('一週前'), pick(one)], [$t('四週前'), pick(four)]].filter((s) => s[1]), cols = [...new Set(sets.flatMap((s) => Object.keys(s[1])))].sort((a, b) => a - b), all = [...new Set(now.m.flatMap((q) => Object.keys(q[1])))].sort((a, b) => a - b)
    const mean = (o) => Object.entries(o).reduce((a, [r, p]) => a + (+r + 12.5) * p, 0) / Object.entries(o).reduce((a, [, p]) => a + p, 0) / 100, days = now.m.map((q) => q[0]), line = (f, n, c, w) => (f ? { n, c, w, v: days.map((d) => { const o = f.m.find((q) => q[0] === d)?.[1]; return o ? mean(o) : null }) } : null), cell = (v) => (nil(v) || v < 0.05 ? '<i class="hc na"></i>' : heat(v, num(v, v >= 99.95 ? 0 : 1)))
    const tab = (rows, first) => `<div class="tw"><table class="grid fed"><thead><tr><th>${first}</th>${rows.c.map((r) => `<th class="${+r === now.lo ? 'cur' : ''}">${range(r)}</th>`).join('')}</tr></thead><tbody>${rows.r.map(([n, o]) => `<tr><th>${n}</th>${rows.c.map((r) => `<td>${cell(o[r])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    return `<div class="two"><div><h3>${$t('下一次會議 {0} 的機率變化（%）', ymd(next))}</h3>${tab({ c: cols, r: sets }, $t('利率區間'))}<h3>${$t('期貨隱含的利率路徑')}</h3>${C.line({ x: days.map(md), names: true, h: 200, right: 48, label: $t('期貨隱含的政策利率路徑'), panels: [{ fmt: (v) => `${num(v)}%`, s: [line(four, $t('四週前'), GREY, 1.5), line(one, $t('一週前'), S2, 1.5), line(now, $t('現在'), S1)].filter(Boolean) }] })}<div class="legend"><span><i style="background:${S1}"></i>${$t('現在')}</span><span><i style="background:${S2}"></i>${$t('一週前')}</span><span><i style="background:${GREY}"></i>${$t('四週前')}</span></div></div><div><h3>${$t('每次會議之後，利率落在各區間的機率（%）')}</h3>${tab({ c: all, r: now.m.map(([d, o]) => [ymd(d), o]) }, $t('會議'))}<p class="fine">${$t('由聯邦基金期貨推算，算法和 CME FedWatch 相同，通常相差不到 0.2 個百分點。底線是現在的政策利率區間。')}</p></div></div>`
  }
  const CURVE = [['y3m', $t('3 月')], ['y2', $t('2 年')], ['y5', $t('5 年')], ['y7', $t('7 年')], ['y10', $t('10 年')], ['y20', $t('20 年')], ['y30', $t('30 年')]]
  T.macro = (x) => {
    const { R, L } = x; if (!L || x.li < 0) return sec($t('宏觀'), '', none($t('找不到 data/series.js 裡這一週的數據。')))
    const rw = App.ui('rw', '156'), at = (k) => CURVE.map(([s]) => L.v[s]?.[x.li - k] ?? null), pc0 = L.pc, pe = pc0 ? pc0.d.findLastIndex((d) => d <= x.S.asof) : -1
    const put = pe > 20 ? [['e', $t('個股選擇權 Put/Call'), $t('近一年每日。高是恐慌，低是自滿，看 10 日平均。')], ['t', $t('全部選擇權 Put/Call'), $t('近一年每日。包含指數選擇權，機構避險占較大比重。')]].map(([k, t, how]) => `<figure><figcaption><h3>${t}</h3><p>${how}</p></figcaption>${C.line({ x: pc0.d.slice(0, pe + 1).slice(-252), h: 168, right: 48, left: 34, label: t, panels: [{ fmt: (v) => num(v), s: [{ n: $t('每日'), v: pc0[k].slice(0, pe + 1).slice(-252), c: GREY, w: 1 }, { n: $t('10 日平均'), v: C.sma(pc0[k].slice(0, pe + 1), 10).slice(-252), c: S1 }] }] })}<div class="legend"><span><i style="background:${GREY}"></i>${$t('每日')}</span><span><i style="background:${S1}"></i>${$t('10 日平均')}</span></div></figure>`).join('') : ''
    return `${sec($t('Fed 會怎麼做'), '', note(R?.notes?.rates) + fed(x))}
      ${sec($t('殖利率曲線'), '', `<div class="two">${C.line({ x: CURVE.map((c) => c[1]), names: true, h: 230, right: 48, label: $t('美國公債殖利率曲線'), panels: [{ fmt: (v) => `${num(v)}%`, s: [{ n: $t('一年前'), v: at(52), c: GREY, w: 1.5, end: false }, { n: $t('四週前'), v: at(4), c: S3, w: 1.5, end: false }, { n: $t('一週前'), v: at(1), c: S2, w: 1.5, end: false }, { n: $t('現在'), v: at(0), c: S1, w: 2.4 }] }] })}<div class="tw"><table class="mini wide"><thead><tr><th></th>${CURVE.map((c) => `<th class="n">${c[1]}</th>`).join('')}</tr></thead><tbody>${[[$t('現在'), 0, S1], [$t('一週前'), 1, S2], [$t('四週前'), 4, S3], [$t('一年前'), 52, GREY]].map(([t, k, c]) => `<tr><td><i class="key" style="background:${c}"></i>${t}</td>${at(k).map((v) => `<td class="n">${num(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`)}
      ${MON.map(([k, g, list], i) => sec(g, '', (k === 'rates' ? '' : note(R?.notes?.[k])) + `<div class="mon">${list.map(monitor(x, +rw)).join('')}${k === 'risk' ? put : ''}</div>`, i ? '' : seg('rw', RW, rw))).join('')}
      <p class="fine">${$t('信用利差只有近三年，因為 FRED 只公開這麼多。故事股一圖由 2024 年底開始。')}</p>`
  }

  // ---- 泡沫 ------------------------------------------------------------------------------------------------------------------
  const pips = (n) => `<span class="pips" data-tip="${$t('{0}／5', n)}">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`
  T.bubble = (x) => {
    const { R, PR, toc } = x, it = R?.bubble?.items ?? [], norm = (s) => s.replace(/\s/g, ''), old = new Map((PR?.bubble?.items ?? []).map((q) => [norm(q.metric), q.score]))
    const all = toc.weeks.filter((q) => q.w <= x.w && !nil(q.bubble)), line = all.slice(-60), wk = all.slice(-20)
    const m = R?.metrics ?? {}, meta = (k) => m.meta?.[k], card = (t, k, body) => `<div><h3>${t}</h3>${meta(k) ? `<p class="hl"><b>${txt(meta(k).highlightNum)}</b> ${txt(meta(k).highlightLabel)}</p>` : ''}${body}${meta(k) ? `<div class="small">${points(meta(k).analysis)}</div>` : ''}</div>`
    const pair = (rows, a, b, f) => { const top = Math.max(...rows.flatMap((r) => [r.a ?? 0, r.b ?? 0])); return `<div class="legend"><span><i style="background:${GREY}"></i>${esc(a)}</span>${b ? `<span><i style="background:${S1}"></i>${esc(b)}</span>` : ''}</div><div class="pairs">${rows.map((r) => `<div class="pr"><span>${esc(r.n)}</span><div><i style="width:${(100 * r.a) / top}%;background:${b ? GREY : S1}"></i><b>${f(r.a)}</b></div>${b ? `<div><i style="width:${(100 * r.b) / top}%;background:${S1}"></i><b>${f(r.b)}</b></div>` : ''}</div>`).join('')}</div>` }
    if (!it.length) return sec($t('泡沫評分'), '', none(R ? $t('這一週的舊週報沒有泡沫評分。') : NOREPORT))
    const total = it.reduce((a, q) => a + q.score, 0), was = PR?.bubble?.items?.length ? PR.bubble.items.reduce((a, q) => a + q.score, 0) : null
    return `${sec($t('泡沫評分 {0}／55{1}', total, nil(was) ? '' : was === total ? $t('，和上週一樣') : total > was ? $t('，比上週高 {0} 分', total - was) : $t('，比上週低 {0} 分', was - total)), $t('11 個項目，每項 0 至 5 分，分數愈高代表愈熱。評分由每週分析判斷。'), note(R.bubble.conclusion) + (line.length < 2 ? '' : C.line({ x: line.map((q) => q.w), h: 200, right: 34, left: 28, label: $t('泡沫總分'), panels: [{ lo: Math.min(20, ...line.map((q) => q.bubble)), hi: Math.max(45, ...line.map((q) => q.bubble)), fmt: (v) => `${v}`, s: [{ n: $t('泡沫總分'), v: line.map((q) => q.bubble), c: S1, wash: true }] }] })))}
      ${sec($t('每項分數的變化'), $t('顏色愈深，分數愈高。'), `<div class="tw"><table class="grid bub"><thead><tr><th></th>${wk.map((q) => `<th>${md(q.w)}</th>`).join('')}</tr></thead><tbody>${toc.bubbleItems.map((n, i) => `<tr><th>${esc(App.half(n))}</th>${wk.map((q) => `<td>${heat(nil(q.items[i]) ? null : q.items[i] * 19, q.items[i], $t('{0}，{1}：{2} 分', App.half(n), ymd(q.w), q.items[i]), 'warm')}</td>`).join('')}</tr>`).join('')}<tr class="tot"><th>${$t('總分')}</th>${wk.map((q) => `<td><b>${q.bubble}</b></td>`).join('')}</tr></tbody></table></div>`)}
      ${sec($t('逐項說明'), '', `<div class="items">${[...it].sort((a, b) => b.score - a.score).map((q) => { const o = old.get(norm(q.metric)); return `<div><h3>${txt(App.half(q.metric))}</h3>${pips(q.score)}<span class="dimt">${nil(o) || o === q.score ? '' : $t('上週 {0}', o)}</span>${points(q.desc)}</div>` }).join('')}</div>`)}
      ${m.capex || m.ipo || m.margin ? sec($t('AI 資金鏈'), '', `<div class="three">${m.capex ? card($t('雲端資本支出（十億美元）'), 'capex', pair(m.capex.rows.map((r) => ({ n: r.name, a: r.prior, b: r.proj })), m.capex.priorLabel, m.capex.projLabel, (v) => num(v, 0))) : ''}${m.ipo ? card($t('大型新股與未上市公司估值（十億美元）'), 'ipo', pair([...m.ipo].sort((a, b) => b.value - a.value).map((r) => ({ n: r.name, a: r.value })), $t('估值'), '', (v) => num(v, 0))) : ''}${m.margin ? card($t('NVIDIA 毛利率（%）'), 'margin', C.line({ x: m.margin.map((q) => q.quarter), names: true, h: 190, right: 46, left: 30, label: $t('NVIDIA 毛利率'), panels: [{ lo: Math.min(68, ...m.margin.map((q) => q.margin)), hi: Math.max(78, ...m.margin.map((q) => q.margin)), fmt: (v) => `${num(v, 1)}%`, s: [{ n: $t('毛利率'), v: m.margin.map((q) => q.margin), c: S1 }] }] })) : ''}</div>`) : ''}`
  }

  // ---- 觀察 -------------------------------------------------------------------------------------------------------------------
  const KIND = ['add', 'hold', 'trim', 'watch'], rule = (h, k) => (h?.[k] ? { m: h.ticker, ...h[k] } : null), says = (c, own) => `${c.m === own ? '' : (App.METRIC[c.m] ?? `${c.m} `) + App.gap}${App.OPS[c.op]} ${App.level(c.m, c.v)}`
  const gapCell = (S, h, k) => { const c = rule(h, k), j = c && judge(S, c); if (!c) return '<span class="dimt">—</span>'; return `${says(c, h.ticker)}<small>${j ? (j.met ? (k === 'stop' ? $t('已觸發') : $t('已達到')) : $t('還差 {0}', j.gap)) : ''}</small>` }
  T.watch = (x) => {
    const { S, R } = x, said = new Map((R?.portfolio?.[0]?.holdings ?? []).map((h) => [h.ticker, h])), all = x.toc.watch.filter((w) => S.tick[w.t]).map((w) => ({ t: w.t, n: $n(w.n), k: S.tick[w.t], h: said.get(w.t) })), H = all.flatMap((r) => r.h ?? [])
    // the headings sort as in every other table: {t: heading, c: class, v: row => what to sort by, up: from the smallest first, f: row => html}
    const away = (k) => (r) => { const c = rule(r.h, k), j = c && judge(S, c); return j ? (j.met ? -1 : 1) * j.far : null }, move = (t, k, c = '') => ({ t, c: `n${c}`, v: (r) => r.k[k], f: (r) => `${chg(r.k[k])}${k === 'w' && r.k.from ? `<sup data-tip="${$t('沒有 {0} 的收市價，由 {1} 起計', md(S.prev), md(r.k.from))}">*</sup>` : ''}` })
    const close = (r) => { const c = rule(r.h, 'stop'), j = c && judge(S, c); return j && !j.met && j.far < 2 }, ruled = H.some((h) => h.kind || h.stop), cols = [
      { t: $t('代號'), c: 'sy', v: (r) => r.t, up: 1, f: (r) => `<b>${esc(r.t)}</b><small>${esc(r.n)}</small>` }, ...(ruled ? [{ t: $t('動作'), c: 'kd', v: (r) => (r.h?.kind ? KIND.indexOf(r.h.kind) : null), up: 1, f: (r) => (r.h?.kind ? `<span class="chip ${r.h.kind}">${zh.kind[r.h.kind]}</span>` : '') }] : []), { t: $t('收市'), c: 'n', v: (r) => r.k.c, f: (r) => num(r.k.c) },
      ...(x.carry ? [move($t('一日'), 'd1'), move($t('一週'), 'w', ' x1')] : [move($t('一週'), 'w'), move($t('四週'), 'w4', ' x1')]), { t: $t('近一年'), c: 'x1', f: (r) => C.spark(yearLine(r.k), { w: 84 }) },
      ...(ruled ? [{ t: $t('失效線'), c: 'gp', v: away('stop'), up: 1, f: (r) => gapCell(S, r.h, 'stop') }, { t: $t('加碼線'), c: 'gp x1', v: away('add'), up: 1, f: (r) => gapCell(S, r.h, 'add') }] : []), { t: $t('處理'), c: 'ac', f: (r) => txt(r.h?.action ?? '') },
    ]
    const kept = `watch-${cols.length}`, [i, way] = App.ui(`sort-${kept}`, [0, 1]), by = cols[i]?.v ?? cols[0].v, rows = [...all].sort((a, b) => { const p = by(a), q = by(b); return nil(p) ? (nil(q) ? 0 : 1) : nil(q) ? -1 : (p < q ? -1 : p > q ? 1 : 0) * way }); App.order.own = rows.map((r) => r.t)
    // each chart has a place of its own, "h-" and the symbol; its files come when the row is opened
    const chart = (t) => block(`h-${t}`, () => {
      const high = innerWidth < 760 ? 330 : 390; if (App.waiting(t)) return `<p class="none" style="min-height:${high + 60}px">${$t('走勢圖載入中')}</p>`
      const c = daily(x, t, `h-${t}`, { H: high }); if (!c) return none($t('這一週沒有這一檔的走勢圖數據。'))
      return `<div class="tools day">${spans(c.v, 'span2')}${App.see(t, 'own', $t('放大看圖'), 'link')}</div>${c.legend}${c.html}${block(`h-${t}T`, () => { const p = c.now(); return p ? `<p class="fine">${$t('{0}：VAH {1}、POC {2}、VAL {3}，收市在{4}', period(c.seen(), x.w), C.price(p.va[2]), C.price(p.va[1]), C.price(p.va[0]), where(c.rows.at(-1)[4])(p.va))}${rough(p)}</p>` : '' })}`
    })
    const body = ({ t, h }) => { const l = [[$t('現況'), h?.status], [$t('處理'), h?.action], [$t('本週走勢'), x.carry ? '' : h?.trigger], [$t('風險'), h?.risk], [$t('失效'), h?.invalid], [$t('留意'), h?.watch]].filter((q) => q[1]).map(([a, b]) => `<dt>${a}</dt><dd>${prose(b)}</dd>`).join('') + (reports(x, t) ? `<dt>${$t('下次財報')}</dt><dd>${reported(x, t)}</dd>` : ''); return `<div class="hd${l ? '' : ' one'}">${l ? `<dl>${l}</dl>` : ''}<div>${chart(t)}</div></div>` }
    const list = (l, f) => l.map(f).join($t('、')), soon = all.map((r) => [r.t, reports(x, r.t)]).filter((q) => q[1]?.soon), hit = x.carry ? H.flatMap((h) => ['stop', 'add'].map((k) => [h, k, rule(h, k)])).filter(([, , c]) => c && judge(S, c)?.met) : [], near = H.map((h) => ({ h, j: judge(S, rule(h, 'stop')) })).filter((q) => q.j && !q.j.met && q.j.far < 2).sort((a, b) => a.j.far - b.j.far), alert = (s) => `<p class="alert">${s}</p>`
    return sec($t('觀察'), KIND.map((k) => [k, H.filter((h) => h.kind === k)]).filter((q) => q[1].length).map(([k, l]) => `${zh.kind[k]} ${list(l.map((h) => h.ticker).sort(), (t) => t)}`).join($t('；')) + (ruled ? $t('。') : ''),
      (hit.length ? alert($t('<b>{0} 收市已經到的線：</b>{1}', md(S.asof), list(hit, ([h, k, c]) => $t('{0}（{1}，{2}）', h.ticker, k === 'stop' ? $t('失效線') : $t('加碼線'), says(c, h.ticker))))) : '') + (soon.length ? alert($t('<b>一週內公布財報（預計）：</b>{0}', list(soon, ([t, r]) => $t('{0}（{1}）', t, [md(r.d), r.t].filter(Boolean).join(App.gap))))) : '') + (near.length ? alert($t('<b>離失效線不到 2%：</b>{0}', list(near, (q) => $t('{0}（還差 {1}）', q.h.ticker, q.j.gap)))) : '')
      + `<div class="hold${ruled ? '' : ' plain'}"><div class="hh">${cols.map((c, k) => `<span class="${c.c.replace('sy', '').replace('gp', '')}"${k === i ? ` aria-sort="${way < 0 ? 'descending' : 'ascending'}"` : ''}>${c.v ? `<button type="button" data-sort="${kept}" data-i="${k}" data-dir="${k === i ? -way : c.up ? 1 : -1}" data-live-of="">${c.t}</button>` : c.t}</span>`).join('')}</div>${rows.map((r) => `<details class="hr"><summary>${cols.map((c) => `<span class="${c.c}${c.c === 'gp' && close(r) ? ' close' : ''}">${c.f(r)}</span>`).join('')}</summary>${body(r)}</details>`).join('')}</div>
      <p class="fine">${$t('點欄名可以排序，點一檔看圖和詳細分析。名單在 data/watchlist.json，加了代號，下一次掃描就有數字，下一份週報會寫處理方式。')}</p>`, `<button type="button" class="link" data-all=".hold .hr">${$t('全部展開')}</button>`)
  }

  // ---- what became of the buy points so far, from data/record.js
  /** Its rows up to the week on screen: {d: the day, s, tight, px: bought at, sl, out: sold for good, or '', k: targets reached, r: result in multiples of the risk}. */
  const traded = (x) => (window.WEEKLY.trades?.rows ?? []).filter((r) => r[0] <= x.S.asof).map(([d, s, tight, px, sl, out, k, r]) => ({ d, s, tight, px, sl, out, k, r }))
  /** n, the average m with its margin e (95%, from week to week, because the buy points of one week rise and fall together), up: the share that made money, sum, how many reached each target, and how many are still held. */
  const tally = (l) => {
    const n = l.length, sum = l.reduce((a, q) => a + q.r, 0), m = n ? sum / n : null, wk = new Map(); for (const q of l) { const w = Volume.weekOf([q.d]); wk.set(w, (wk.get(w) ?? 0) + q.r - m) }
    return { n, sum, m, e: n ? (1.96 * Math.sqrt([...wk.values()].reduce((a, v) => a + v * v, 0))) / n : null, up: n ? (100 * l.filter((q) => q.r > 0).length) / n : null, t1: l.filter((q) => q.k > 0).length, t2: l.filter((q) => q.k > 1).length, open: l.filter((q) => !q.out).length }
  }
  const times = (v, d = 2) => `<span class="${App.tone(v)}">${sg(v, d)}R</span>`
  const results = (x) => {
    const all = traded(x); if (all.length < 20) return ''
    const by = [[$t('均線密集'), all.filter((q) => q.tight), S1], [$t('回到均線'), all.filter((q) => !q.tight), GREY]], days = [...new Set(all.map((q) => q.d))], run = (l) => { const at = new Map(); for (const q of l) at.set(q.d, (at.get(q.d) ?? 0) + q.r); let a = 0; return days.map((d) => (a += at.get(d) ?? 0)) }, last = [...all].reverse(), on = (d) => (d.slice(0, 4) === x.S.asof.slice(0, 4) ? md(d) : ymd(d))
    return sec($t('買點的成績'), $t('{0} 以來，領先股每次出現買點都照規則買賣的話，共 {1} 次。1R 是買入價到停損的距離，虧一次大約 −1R。', ymd(all[0].d), num(all.length, 0)), `<div class="two w73"><div>${C.line({ x: days, h: 230, right: 52, label: $t('買點的成績，累計'), panels: [{ zero: true, fmt: (v) => `${sg(v, 0)}R`, s: by.map(([n, l, c]) => ({ n, v: run(l), c, w: 1.8 })) }] })}<div class="legend">${by.map(([n, , c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div></div>
      <div><div class="tw"><table class="mini wide"><thead><tr><th>${$t('買在')}</th><th class="n">${$t('次數')}</th><th class="n">${$t('賺錢')}</th><th class="n" data-tip="${$t('後面是誤差範圍。範圍包括零，就還不能說有優勢')}">${$t('平均')}</th><th class="n">${$t('加起來')}</th><th class="n" data-tip="${$t('到過停利 1 的次數')}">TP1</th></tr></thead><tbody>${[...by, [$t('全部'), all]].map(([n, l]) => { const t = tally(l); return `<tr><td>${n}</td><td class="n">${num(t.n, 0)}</td><td class="n">${num(t.up, 0)}%</td><td class="n">${times(t.m)} <span class="dimt">±${num(t.e, 2)}</span></td><td class="n">${times(t.sum, 0)}</td><td class="n">${t.t1}</td></tr>` }).join('')}</tbody></table></div><p class="fine">${$t('用出現買點那天的收市價買，跌破當天低點就走，3R 和 5R 各賣三分之一，其餘收市跌破 10 日線賣出，已扣 0.1% 成本。同一檔還拿著時再出現的不算。{0} 以前是事後補算的，用的是那一天的股票名單，之前下市的不在內，所以實際會差一點。', ymd(window.WEEKLY.trades.back))}</p></div></div>
      <div class="past">${table({ id: 'rec', cls: 'led', limit: 10, unit: $t('次'), rows: last, card: (q) => q.s, cols: [{ t: $t('代號'), f: (q) => `<b>${q.s}</b>`, v: (q) => q.s, up: 1 }, { t: $t('買入日'), f: (q) => on(q.d), v: (q) => q.d }, { t: $t('買在'), f: (q) => (q.tight ? $t('均線密集') : $t('回到均線')), v: (q) => q.tight }, { t: $t('買入'), c: 'n x1', f: (q) => num(q.px) }, { t: 'SL', c: 'n x1', f: (q) => num(q.sl) }, { t: $t('賣出日'), f: (q) => (q.out ? on(q.out) : `<span class="chip hold">${$t('還拿著')}</span>`), v: (q) => q.out || '9' }, { t: $t('停利'), c: 'n x1', f: (q) => ['—', 'TP1', 'TP2'][q.k], v: (q) => q.k }, { t: $t('結果'), c: 'n', f: (q) => times(q.r), v: (q) => q.r }] })}</div>`)
  }

  // ---- the buy points of the week ahead, in prices. The days they are worked out from come with the week's own charts, after the page
  /** [{s, r: its row among the leaders, p: the plan, c: the close, turn, tight, back, mine}, ...]: the leaders at a buy point or right next to one, and whatever the reader has put prices in for. Those at one come first, of these the ones with tight averages, then the strongest. */
  const chances = (x) => {
    const lead = new Map(x.S.stocks.map((r) => [r.s, r])), put = App.ui('plans', {}), out = []
    for (const s of new Set([...lead.keys(), ...Object.keys(put).filter((k) => put[k].w <= x.w)])) {
      const r = lead.get(s), rows = kept(x, s) ?? shelf(x, s), pl = rows?.length > 4 && planOf(x, s, rows), p = pl && pl.now(); if (!p) continue
      const q = { s, r, p, c: pl.close, turn: p.kind === 'turn' || (p.kind === 'report' && Plan.ready.turn(r?.av)), tight: Plan.ready.tight(r?.av), back: Plan.ready.back(r?.av), mine: Object.keys(p.mine).length > 0 }; if (q.turn || q.tight || q.back || q.mine) out.push(q)
    }
    return out.sort((a, b) => b.turn - a.turn || (a.turn && (b.p.was === 'tight') - (a.p.was === 'tight')) || (b.r?.rs ?? 0) - (a.r?.rs ?? 0))
  }
  /** The same symbols for tradingview/buy_points.pine, with their exchange: 40 at most, those still to come first. */
  const tv = (rows) => rows.filter((q) => q.turn || q.tight || q.back).sort((a, b) => a.turn - b.turn).slice(0, 40).map((q) => `${q.r?.x ? `${q.r.x}:` : ''}${q.s.replace('-', '.')}`).join(',')
  const buys = (x) => sec($t('可以等的買點'), $t('領先股裡均線密集、或跌回均線旁邊的。點一檔可以看圖和改價，改過的價也會列在這裡。'), block('buys', () => {
    if (x.e.charts && !x.now.charts) return `<p class="none">${$t('載入中')}</p>`
    const all = chances(x), LIST = { all: [$t('全部'), () => true], turn: [$t('{0} 出現買點', md(x.S.asof)), (q) => q.turn], tight: [$t('均線密集'), (q) => q.tight], back: [$t('回到均線'), (q) => q.back], mine: [$t('我改過的'), (q) => q.mine] }, on = LIST[App.ui('buyf', 'all')] && all.some(LIST[App.ui('buyf', 'all')][1]) ? App.ui('buyf', 'all') : 'all', rows = all.filter(LIST[on][1]); if (!all.length) return none($t('這一週沒有均線密集或回到均線的領先股。'))
    const cell = (v, from, q, k) => `${q.p.mine[k] ? `<b data-tip="${$t('你填的數字')}">${num(v)}</b>` : num(v)} <small>${pc(away(v, from), 1)}</small>`
    return `<div class="tools">${seg('buyf', Object.entries(LIST).filter(([k, [, f]]) => k === 'all' || all.some(f)).map(([k, [t, f]]) => [k, `${t}<span class="cnt">${all.filter(f).length}</span>`]), on, 'buys')}<button type="button" class="link" data-copy="${rows.map((q) => q.s).join(',')}">${$t('複製 {0} 個代號', rows.length)}</button>${x.w === x.toc.weeks.at(-1).w && on !== 'mine' ? `<button type="button" class="link" data-tip="${$t('最多 40 檔，還沒到買點的排先。貼到 README 寫的 TradingView 指標，收市前會通知你')}" data-copy="${tv(rows)}">${$t('複製給 TradingView')}</button>` : ''}</div>
      ${table({ id: 'buy', live: 'buys', cls: 'buys', limit: 15, rows, card: (q) => q.s, cols: [
        { t: $t('代號'), f: (q) => `<b>${q.s}</b>`, v: (q) => q.s, up: 1 }, { t: $t('公司'), c: 'nm x1', f: (q) => esc(q.r?.n ?? WEEKLY.company?.[q.s] ?? '') }, { t: $t('行業'), c: 'nm x2', f: (q) => (q.r ? esc($n(q.r.i)) : ''), v: (q) => (q.r ? $n(q.r.i) : null), up: 1 },
        { t: $t('買在'), tip: $t('均線密集買在最高的一條，跌穿三條才算錯；其他買在收市價下方最近的一條'), f: (q) => (q.p.kind === 'turn' ? `<span class="chip on" data-tip="${$t('盤中跌到均線，收市又站回上面')}">${$t('出現買點')}</span> <small class="nb">${q.p.was === 'tight' ? $t('均線密集') : $t('{0} 日線', q.p.line)}</small>` : q.p.kind === 'mine' ? $t('自己填') : q.p.kind === 'report' ? $t('週報') : q.p.kind === 'tight' ? $t('均線密集') : $t('{0} 日線', q.p.line)), v: (q) => ({ turn: 0, tight: 1, back: 2 }[q.p.kind] ?? 3), up: 1 },
        { t: $t('收市'), c: 'n x1', f: (q) => num(q.c), v: (q) => q.c }, { t: $t('買入'), c: 'n', tip: $t('後面是離收市價多遠'), f: (q) => cell(q.p.buy, q.c, q, 'buy'), v: (q) => away(q.p.buy, q.c) }, { t: 'SL', c: 'n', tip: $t('停損。後面是離買入價多遠'), f: (q) => cell(q.p.sl, q.p.buy, q, 'sl'), v: (q) => away(q.p.sl, q.p.buy) }, { t: 'TP1', c: 'n', tip: $t('停利 1，賣三分之一。後面是離買入價多遠'), f: (q) => cell(q.p.t1, q.p.buy, q, 't1') }, { t: 'TP2', c: 'n', tip: $t('停利 2，再賣三分之一。後面是離買入價多遠'), f: (q) => cell(q.p.t2, q.p.buy, q, 't2') },
        { t: $t('財報'), c: 'n', tip: $t('下次公布財報的日子，Nasdaq 日曆的預計'), f: (q) => reported(x, q.s), v: (q) => reports(x, q.s)?.d ?? null, up: 1 }, { t: 'RS', c: 'n', tip: $t('一、三、六個月漲幅在全部美股的百分位，三個平均'), f: (q) => (q.r ? Math.floor(q.r.rs) : ''), v: (q) => q.r?.rs ?? null }, { t: $t('日波幅'), c: 'n x2', tip: $t('20 日平均的高低差'), f: (q) => (q.r ? `${num(q.r.adr, 1)}%` : ''), v: (q) => q.r?.adr ?? null }] })}
      <p class="fine">${$t('還沒到價的，等它跌到買入價、當天又站回去才買，停損改用當天低點。「出現買點」是當天已經這樣走過，買入是收市價，SL 是當天低點。照規則算出來的數字，不是投資建議。')}${(() => { const l = traded(x), [a, b] = [1, 0].map((k) => tally(l.filter((q) => q.tight === k))); return a.n && b.n ? `<br>${$t('{0} 以來 {1} 次買點：均線密集的平均 {2}，回到均線的平均 {3}。{4}', ymd(l[0].d), num(l.length, 0), times(a.m), times(b.m), `<a href="#${x.w}/history">${$t('看成績')}</a>`)}` : '' })()}</p>`
  }))

  // ---- 計劃 ------------------------------------------------------------------------------------------------------------------------
  const SIDE = { bull: [$t('偏多'), 'up'], warn: [$t('中性'), 'warn'], bear: [$t('偏空'), 'down'] }, ACT = { buy: $t('買進'), sell: $t('賣出'), hold: $t('持有'), risk: $t('風險'), rotate: $t('輪動') }
  T.plan = (x) => {
    const { S, R, PR } = x, p = R?.tradingPlan; if (!p?.scenarios?.length) return buys(x) + sec($t('下週計劃'), '', none(R ? $t('這一週的舊週報沒有計劃。') : NOREPORT))
    const wrote = x.carry ?? x.w, done = App.ui(`done-${wrote}`, []), g = R.metrics?.gamma, o = p.lastWeekOutcome, spot = S.tick.SPY.c
    const board = (list) => list.map((c) => { const j = c.m ? judge(S, c) : null; return `<tr><td>${chip(SIDE[c.side][0], SIDE[c.side][1])}</td><td>${txt(c.text)}</td><td class="n">${j ? App.level(c.m, j.now) : ''}</td><td class="n">${j ? (j.met ? `<b>${$t('已成立')}</b>` : $t('還差 {0}', j.gap)) : `<span class="dimt">${$t('自行判斷')}</span>`}</td></tr>` }).join('')
    const last = [...(PR?.portfolio?.[0]?.holdings ?? []).flatMap((h) => ['stop', 'add'].map((k) => [k, h, rule(h, k)])).filter((q) => q[2]).map(([k, h, c]) => ({ t: $t('{0} {1}：{2}', h.ticker, k === 'stop' ? $t('失效線') : $t('加碼線'), says(c, h.ticker)), m: c.m, j: judge(S, c) })), ...(PR?.triggers ?? []).filter((c) => c.m).map((c) => ({ t: c.text, m: c.m, j: judge(S, c) }))].filter((q) => q.j)
    const turn = p.turningPoints, levelsNow = levels(x)
    return `${buys(x)}
      ${sec($t('三種走勢'), $t('機率加起來是 100%。'), `<div class="scen">${p.scenarios.map((s) => `<article class="${s.active ? 'on' : ''}"><header><b>${s.prob}%</b>${chip(SIDE[s.tone]?.[0], SIDE[s.tone]?.[1])}${s.active ? `<span class="chip on">${$t('最可能')}</span>` : ''}</header><h3>${txt(s.title.replace(/^劇本.[:：]\s*/, ''))}</h3>${prose(s.narrative)}<h4>${$t('怎麼做')}</h4>${prose(s.action)}</article>`).join('')}</div>`)}
      ${sec($t('要做的事'), $t('做完可以打勾，只記在這個瀏覽器。'), `<ul class="todo">${(p.actions ?? []).map((a, i) => `<li><label><input type="checkbox" data-done="${wrote}" data-i="${i}"${done.includes(i) ? ' checked' : ''}><span><b>${ACT[a.type] ?? ''}</b><span>${txt(a.text)}</span></span></label></li>`).join('')}</ul>`)}
      ${R.triggers?.length ? sec($t('改變看法的條件'), x.carry ? $t('用 {0} 收市價核對。', md(S.asof)) : $t('用這一週收市價核對。'), `<div class="tw"><table class="trig"><thead><tr><th></th><th>${$t('條件')}</th><th class="n">${$t('現在')}</th><th class="n">${$t('狀態')}</th></tr></thead><tbody>${board([...R.triggers].sort((a, b) => (a.side === b.side ? 0 : a.side === 'bull' ? -1 : 1)))}</tbody></table></div>`) : turn ? sec($t('改變看法的條件'), '', `<div class="two">${['bull', 'bear'].map((k) => `<div>${k === 'bull' ? chip($t('轉為偏多'), 'up') : chip($t('轉為偏空'), 'down')}${(turn[k] ?? []).map((q) => `<div class="turn"><b>${txt(q.bold.replace(/[:：]\s*$/, ''))}</b>${prose(q.text)}</div>`).join('')}</div>`).join('')}</div>`) : ''}
      ${sec($t('價位'), $t('SPY 收 {0}。', num(spot)), `<div class="two w73"><div class="tw"><table class="lvls"><tbody>${[...levelsNow, { p: spot, t: $t('現價'), now: 1 }].sort((a, b) => b.p - a.p).map((l) => `<tr class="${l.now ? 'now' : ''}"><td class="n"><b>${num(l.p, l.p % 1 ? 1 : 0)}</b></td><td>${txt(l.t)}</td><td class="n">${l.now ? '' : pc(100 * (l.p / spot - 1), 1)}</td></tr>`).join('')}</tbody></table></div>${g ? `<div><h3>${$t('選擇權 Gamma')}</h3><p class="fine">${txt(g.asOf)}</p><div class="gm">${prose(g.note)}</div></div>` : '<div></div>'}</div>`)}
      ${R.calendar?.length ? sec($t('行事曆'), '', calendar(R)) : ''}
      ${o || last.length ? sec($t('上週的判斷對不對'), '', (o ? `<div class="outc"><p><span class="chip ${o.hit ? 'add' : 'trim'}">${o.hit ? $t('應驗') : $t('沒有應驗')}</span> <b>${txt(o.scenarioTitle)}</b></p>${prose(o.note)}</div>` : '') + (last.length ? `<h3>${$t('上週寫下的條件')}</h3><div class="tw"><table class="mini wide"><tbody>${last.map((q) => `<tr><td>${txt(q.t)}</td><td class="n">${$t('現在 {0}', App.level(q.m, q.j.now))}</td><td class="n">${q.j.met ? `<b>${$t('收市時成立')}</b>` : q.j.ever ? $t('週內成立過，收市時不成立') : $t('沒有觸發')}</td></tr>`).join('')}</tbody></table></div>` : '')) : ''}`
  }

  // ---- 歷史 ----------------------------------------------------------------------------------------------------------------------------
  T.history = (x) => {
    const W = x.toc.weeks, sv = x.L ? new Map(x.L.w.map((w, i) => [w, x.L.v.spy[i]])) : new Map(), next = (w) => { const i = x.L?.w.indexOf(w) ?? -1; return i >= 0 && x.L.w[i + 1] && !W.find((q) => q.w === x.L.w[i + 1])?.part ? 100 * (x.L.v.spy[i + 1] / sv.get(w) - 1) : null }
    // the call made in week i is judged by the report of week i + 1
    const calls = W.map((q, i) => ({ q, out: W[i + 1]?.out ?? null, nx: next(q.w) })), judged = calls.filter((c) => c.q.active && c.out), hits = judged.filter((c) => c.out.hit).length, avg = judged.length ? judged.reduce((a, c) => a + c.q.active.p, 0) / judged.length : 0
    const by = ['bull', 'warn', 'bear'].map((t) => { const l = judged.filter((c) => c.q.active.tone === t && !nil(c.nx)); return { t, n: l.length, hit: l.filter((c) => c.out.hit).length, up: l.filter((c) => c.nx > 0).length, m: l.length ? l.reduce((a, c) => a + c.nx, 0) / l.length : null } }).filter((r) => r.n)
    return `${sec($t('判斷的成績'), $t('{0} 次有結果，{1} 次應驗（{2}%）。當時給「最可能」情境的機率平均是 {3}%。', judged.length, hits, judged.length ? num((100 * hits) / judged.length, 0) : '—', num(avg, 0)), `<div class="tw"><table class="mini wide"><thead><tr><th>${$t('當時認為最可能')}</th><th class="n">${$t('次數')}</th><th class="n">${$t('應驗')}</th><th class="n">${$t('之後一週 SPY 上漲')}</th><th class="n">${$t('之後一週平均')}</th></tr></thead><tbody>${by.map((r) => `<tr><td>${SIDE[r.t][0]}</td><td class="n">${r.n}</td><td class="n">${r.hit}</td><td class="n">${r.up}</td><td class="n">${chg(r.m)}</td></tr>`).join('')}</tbody></table></div><p class="fine">${$t('應驗與否由下一週的週報自己判斷，標準不算嚴格。次數不多，只能當參考。')}</p>`)}
      ${results(x)}
      ${sec($t('每一週'), $t('點日期可以回到那一週。'), `<div class="tw"><table class="hist"><thead><tr><th>${$t('週')}</th><th>${$t('重點')}</th><th>${$t('市況')}</th><th class="n">${$t('檢查')}</th><th class="n">${$t('泡沫')}</th><th class="n">SPY</th><th>${$t('最可能情境')}</th><th>${$t('結果')}</th><th class="n">${$t('下一週 SPY')}</th></tr></thead><tbody>${[...calls].reverse().map(({ q, out, nx }) => `<tr class="${q.w === x.w ? 'now' : ''}"><td><a href="#${q.w}/overview">${ymd(q.w)}</a></td><td class="hl">${App.gist(q) ? txt(App.gist(q)) : `<span class="dimt">${q.part ? $t('這一週還沒完，數字到 {0}', md(q.asof)) : $t('只有數字，沒有文字分析')}</span>`}${q.flag ? ` <span class="chip trim" data-tip="${$t('當時的週報有價格寫錯，圖表已用正確數字')}">${$t('原文有誤')}</span>` : ''}</td><td>${zh.state[q.state] ?? ''}</td><td class="n">${nil(q.ok) ? '' : $t('{0}／{1}', q.ok, q.of)}</td><td class="n">${q.bubble ?? ''}</td><td class="n">${chg(q.spy)}</td><td class="hl">${q.active ? `${chip(SIDE[q.active.tone][0], SIDE[q.active.tone][1])} ${q.active.p}%` : ''}</td><td>${out ? `<span class="${out.hit ? 'up' : 'down'}" data-tip="${txt(App.outcome(W, q, out))}">${out.hit ? $t('應驗') : $t('沒有應驗')}</span>` : ''}</td><td class="n">${nil(nx) ? '' : chg(nx)}</td></tr>`).join('')}</tbody></table></div>`)}`
  }
}
