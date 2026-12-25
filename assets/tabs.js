// One function per page. x = {w, e, S: scan, R: report, PR, PS: last week's, pw, toc, L: long series, li: this week's place in it}
(() => {
  const { esc, txt, points, prose, num, sg, pc, chg, md, ymd, zh, sec, seg, chip, note, none, block, table, heat, judge, nil, plain } = App, C = Charts, T = App.tabs
  const S1 = 'var(--s1)', S2 = 'var(--s2)', S3 = 'var(--s3)', GREY = 'var(--ink3)'
  const EXPO = ['防禦', '低於常態', '略低於常態', '常態', '高於常態']
  const NOREPORT = '這一週還沒有文字分析。在 Claude Code 執行 /weekly-update 就會補上。'
  /** The last n weekly values up to the week on screen. */
  const past = (x, k, n) => (x.L?.v[k] && x.li >= 0 ? x.L.v[k].slice(Math.max(0, x.li + 1 - n), x.li + 1) : [])
  const weeksOf = (x, n) => x.L.w.slice(Math.max(0, x.li + 1 - n), x.li + 1)
  const dayEnd = (x) => x.L.d.d.findLastIndex((d) => d <= x.S.asof)
  const srcs = (l) => (l?.length ? `<p class="src">來源：${l.map(([t, u]) => `<a href="${esc(/^https?:/.test(u) ? u : '#')}" target="_blank" rel="noopener">${esc(t)}</a>`).join('、')}</p>` : '')
  /** Lets a headline break after punctuation only. */
  const phrases = (t) => App.tidy(t).split(/(?<=[，：；。、,;:])/).map((q) => `<span class="ph">${esc(q)}</span>`).join('')
  const paras = (list) => `<div class="cols3">${list.map((q) => `<div><h3>${txt(q.bold.replace(/[:：]\s*$/, ''))}</h3>${prose(q.text)}</div>`).join('')}</div>`

  // ---- the ten checks -----------------------------------------------------------------------------------
  const CHECK = {
    trend: ['SPY 高於 50 日線，50 日線高於 200 日線', (c) => `${num(c.x)}／${num(c.y)}／${num(c.z)}`],
    indices: ['SPY、QQQ、IWM、RSP 至少三個高於 50 日線', (c) => `${c.x} 個高於${c.who?.length ? `，${c.who.join('、')} 仍低於` : ''}`],
    breadth: ['過半成分股高於 50 日線', (c) => `${num(c.x, 1)}%`],
    breadthUp: ['這個比例高於四週前', (c) => `${num(c.x, 1)}% 對 ${num(c.y, 1)}%`],
    highs: ['每日創 52 週新高的成分股多於創新低', (c) => `平均 ${num(c.x, 1)}% 對 ${num(c.y, 1)}%`],
    leaders: ['領先股占比高於四週前', (c) => `${num(c.x, 1)}% 對 ${num(c.y, 1)}%`],
    follow: ['上週創新高的股票，本週續漲', (c) => (c.n ? `${c.n} 檔，${num(c.up, 0)}% 上漲，中位數 ${pc(c.x)}` : '不足 10 檔')],
    risk: ['高波動股對低波動股，高於 10 週平均', (c) => `${num(c.x)} 對 ${num(c.y)}`],
    credit: ['高收益債利差低於四週前', (c) => `${num(c.x)}% 對 ${num(c.y)}%`],
    vix: ['VIX 低於 20，也低於三個月 VIX', (c) => `${num(c.x)}，三個月 ${num(c.y)}`],
  }
  const box = (ok, tip = '') => `<i class="ck ${ok === 1 ? 'y' : ok === 0 ? 'n' : 'na'}"${tip ? ` data-tip="${esc(tip)}"` : ''}></i>`
  const passed = (S) => [S.checks.filter((c) => c.ok).length, S.checks.filter((c) => c.ok !== null).length]
  const STATE = { washout: '站上 20 日線的成分股不到兩成', weak: '站上 50 日線的成分股少於四成', mixed: '四成至六成半的成分股站上 50 日線', strong: '超過六成半的成分股站上 50 日線' }

  // ---- 總覽 ---------------------------------------------------------------------------------------------------
  const PH = { success: 'var(--ph1)', warning: 'var(--ph2)', danger: 'var(--ph3)' }, phase = (p) => Object.keys(PH).find((k) => p.color?.includes(k)) ?? 'warning'
  const gauges = (x) => {
    const { S, R, PR, e, pe } = x, v = R?.verdict, now = v?.exposure, was = PR?.verdict?.exposure ?? v?.from, [a, b] = passed(S), ph = [...(R?.macro?.phases ?? [])].sort((a, b) => Object.keys(PH).indexOf(phase(a)) - Object.keys(PH).indexOf(phase(b))), old = PR?.macro?.phases ?? []
    const row = (t, body, cap) => `<div class="g"><h3>${t}</h3><div>${body}${cap ? `<p>${cap}</p>` : ''}</div></div>`
    return `<div class="gauges">
      ${now ? row('股票曝險', `<div class="expo">${EXPO.map((n) => `<span class="${n === now ? 'on' : ''}${n === was && n !== now ? ' was' : ''}">${n.replace(/於/, '於<br>')}</span>`).join('')}</div>`, txt(v.exposureNote) + (was && was !== now ? `<br><span class="dimt">上週：${was}</span>` : '')) : ''}
      ${row('大市檢查', `<div class="cks">${S.checks.map((c) => box(c.ok, `${c.ok === null ? '沒有數據' : c.ok ? '符合' : '不符合'}：${CHECK[c.id][0]}（${CHECK[c.id][1](c)}）`)).join('')}<b>${a}／${b}</b></div>`, pe?.of ? `上週 ${pe.ok}／${pe.of}。${zh.state[S.state]}：${STATE[S.state]}` : `${zh.state[S.state]}：${STATE[S.state]}`)}
      ${nil(e.bubble) ? '' : row('泡沫評分', `<div class="big"><b>${e.bubble}</b><span>／55${pe && !nil(pe.bubble) ? `，上週 ${pe.bubble}` : ''}</span>${C.spark(x.toc.weeks.filter((q) => q.w <= x.w && !nil(q.bubble)).map((q) => q.bubble), { w: 132, h: 30 })}</div>`)}
      ${ph.length ? row('後市機率', C.stack(ph.map((p) => ({ n: plain(p.label), v: p.pct, c: PH[phase(p)], was: old.find((q) => phase(q) === phase(p))?.pct, more: p.desc }))), `<span class="lg">${ph.map((p) => { const o = old.find((q) => phase(q) === phase(p))?.pct; return `<span><i style="background:${PH[phase(p)]}"></i>${esc(plain(p.label).split('/')[0].trim())}${nil(o) || o === p.pct ? '' : `（${sg(p.pct - o, 0)}）`}</span>` }).join('')}</span>`) : ''}
    </div>`
  }
  const INDEX = [['SPY', '標普 500'], ['QQQ', '那斯達克 100'], ['DIA', '道瓊工業'], ['IWM', '羅素 2000'], ['RSP', '標普等權重'], ['SOXX', '半導體']]
  const yearLine = (t) => (t.k ? t.k.map((k) => k?.[3] ?? null) : t.wc ?? [])
  const indices = (S) => table({ id: 'idx', cls: 'led', rows: INDEX.filter(([s]) => S.tick[s]).map(([s, n]) => ({ s, n, t: S.tick[s] })), cols: [
    { t: '指數 ETF', f: (r) => `<b>${r.s}</b> <span class="dimt">${r.n}</span>` }, { t: '收市', c: 'n', f: (r) => num(r.t.c) }, { t: '一週', c: 'n', f: (r) => chg(r.t.w) }, { t: '四週', c: 'n', f: (r) => chg(r.t.w4) }, { t: '今年', c: 'n x1', f: (r) => chg(r.t.ytd, 1) }, { t: '離 52 週高', c: 'n x1', f: (r) => pc(r.t.off, 1) }, { t: '近一年', c: 'n', f: (r) => C.spark(yearLine(r.t)) }] })
  // [reading, series, decimals, unit, how a change is written]
  const MACRO = [['VIX', 'vix', 2, '', 'pt'], ['10Y', 'y10', 2, '%', 'bp'], ['2Y', 'y2', 2, '%', 'bp'], ['HY', 'hy', 2, '%', 'bp'], ['DXY', 'dxy', 2, '', 'pct'], ['BRENT', 'brent', 2, '', 'pct'], ['BTC', 'btc', 0, '', 'pct'], ['P50', 'p50', 1, '%', 'pp'], ['LEAD', 'lead', 1, '%', 'pp']]
  const diff = (a, b, how) => (nil(a) || nil(b) ? '—' : how === 'bp' ? `${sg((a - b) * 100, 0)} bp` : how === 'pct' ? pc(100 * (a / b - 1), 1) : sg(a - b, how === 'pp' ? 1 : 2))
  const place = (list, now) => { const q = list.filter((v) => !nil(v)); return q.length < 40 || nil(now) ? null : { p: Math.round((100 * q.filter((v) => v < now).length) / q.length), n: q.length } }
  const meter = (o) => (o ? `<span class="meter" data-tip="近 ${o.n} 週裡，有 ${o.p}% 的週低於現在"><i style="left:${o.p}%"></i></span><span class="mp">${o.p}</span>` : '—')
  const macro = (x) => table({ id: 'mac', cls: 'led', rows: MACRO.filter(([k]) => x.S.read[k]), cols: [
    { t: '指標', f: ([k]) => App.METRIC[k] + (x.S.read[k][3] && x.S.read[k][3] !== x.S.asof ? ` <span class="dimt">（到 ${md(x.S.read[k][3])}）</span>` : '') }, { t: '現值', c: 'n', f: ([k, , d, u]) => num(x.S.read[k][0], d) + u }, { t: '一週', c: 'n', f: ([k, , , , how]) => diff(x.S.read[k][0], x.S.read[k][1], how) }, { t: '四週', c: 'n', f: ([k, , , , how]) => diff(x.S.read[k][0], x.S.read[k][2], how) }, { t: '近一年', c: 'n', f: ([, s]) => C.spark(past(x, s, 52)) }, { t: '三年位置', c: 'n', tip: '現值排在近三年每週數值的第幾個百分位。0 是三年最低，100 是三年最高', f: ([k, s]) => meter(place(past(x, s, 156), x.S.read[k][0])) }] })
  const moved = (S) => `<table class="mini mv"><thead><tr><th>這一週</th><th>漲最多</th><th>最弱</th></tr></thead><tbody>${[['spdr', '板塊'], ['industry', '行業'], ['style', '風格'], ['country', '國家']].map(([g, t]) => { const l = S.etfs.filter((e) => e.g.split(' ').includes(g) && e.s !== 'SPY' && !nil(e.wp)).sort((a, b) => b.wp - a.wp), f = (q) => `<div class="fl">${q.map((e) => `<span data-tip="${e.s}">${esc(e.n)} ${chg(e.wp, 1)}</span>`).join('')}</div>`; return l.length < 6 ? '' : `<tr><td>${t}</td><td>${f(l.slice(0, 3))}</td><td>${f(l.slice(-3).reverse())}</td></tr>` }).join('')}</tbody></table>`
  const levels = (x) => {
    if (x.R?.levels?.length) return x.R.levels
    const g = x.R?.metrics?.gamma, t = x.S.tick.SPY; return [g && [g.callWall, 'Call Wall'], g && [g.putWall, 'Put Wall'], g && [g.gammaFlip, 'Zero Gamma'], [t.ma50, '50 日線'], [t.ma200, '200 日線']].filter((q) => q && q[0]).map(([p, t]) => ({ p, t }))
  }
  const spyChart = (x, H = 400) => { const d = x.S.spyD; return `<div class="legend"><span><i style="background:${S1}"></i>20 日線</span><span><i style="background:${S2}"></i>50 日線</span><span><i style="background:${S3}"></i>200 日線</span></div>` + C.candles({ d: d.d, o: d.o, h: d.h, l: d.l, c: d.c, lines: [{ n: '20 日線', v: d.m20, c: S1 }, { n: '50 日線', v: d.m50, c: S2 }, { n: '200 日線', v: d.m200, c: S3 }], levels: levels(x), H, label: 'SPY 近六個月日線與關鍵價位' }) }
  const calendar = (R) => (R?.calendar?.length ? `<ol class="cal">${R.calendar.map((c) => `<li class="${c.hot ? 'hot' : ''}"><time>${md(c.d)}<small>週${App.weekday(c.d)}</small></time><div><b>${txt(c.what)}</b>${c.t ? `<span class="dimt"> ${esc(c.t)}</span>` : ''}${c.why ? `<p>${txt(c.why)}</p>` : ''}</div></li>`).join('')}</ol>` : '')

  T.overview = (x) => {
    const { S, R } = x, v = R?.verdict, wh = R?.macro?.whatHappened ?? [], why = v?.reasons ?? []
    return `<section class="hero"><div><h1>${phrases(v?.headline || R?.changeNote || `${zh.state[S.state]}：${num(S.now.p50, 0)}% 的成分股站上 50 日線`)}</h1>
      ${why.length ? `<dl class="why">${why.map((q) => `<dt>${txt(q.bold)}</dt><dd>${txt(q.text)}</dd>`).join('')}</dl>` : wh.length ? `<ul class="why0">${wh.map((q) => `<li>${txt(q.bold.replace(/[:：]\s*$/, ''))}</li>`).join('')}</ul>` : R ? '' : none(NOREPORT)}</div>${gauges(x)}</section>
      ${sec('SPY 與關鍵價位', '近六個月日線。右邊的價位來自這一週的分析。', spyChart(x))}
      ${sec('讀數', `${ymd(S.prev)} 收市對 ${ymd(S.asof)} 收市。bp 是基點，100 bp 等於 1 個百分點。`, `<div class="two rd"><div>${indices(S)}${moved(S)}</div>${macro(x)}</div>`)}
      ${wh.length ? sec('這一週發生什麼', '', paras(wh)) : ''}
      ${R?.calendar?.length ? sec('接下來看什麼', '', calendar(R)) : ''}`
  }

  // ---- 事件 ------------------------------------------------------------------------------------------------------
  const TONE = { success: 'up', warning: 'warn', danger: 'down' }, impact = (e) => TONE[Object.keys(TONE).find((k) => e.impactColor?.includes(k))] ?? ''
  const TAG = { Volatility: '波動', Market: '大盤', Macro: '宏觀', Rotation: '輪動', Earnings: '財報', Breadth: '市寬', Commodity: '商品', Commodities: '商品', GEX: '選擇權', Credit: '信用', Space: '太空', Regulation: '監管', Rates: '利率', Energy: '能源', Crypto: '加密貨幣', Semis: '半導體', IPO: '新股', Politics: '政治', 'M&A': '併購', Policy: '政策' }
  const NEWS = { good: '好消息', bad: '壞消息', mixed: '好壞參半' }, MOVED = { up: '大盤上漲', flat: '大盤沒什麼反應', down: '大盤下跌' }
  T.events = (x) => {
    const ev = x.R?.macro?.events ?? []; if (!ev.length) return sec('事件', '', none(x.R ? '這一週的舊週報沒有事件清單。' : NOREPORT))
    const bad = ev.filter((e) => e.news === 'bad'), good = ev.filter((e) => e.news === 'good'), hold = bad.filter((e) => e.moved !== 'down').length, fade = good.filter((e) => e.moved !== 'up').length
    const sum = bad.length + good.length ? `<div class="react">${[[hold, bad, '件壞消息出來後，大盤沒有明顯跌'], [fade, good, '件好消息出來後，大盤沒有漲']].filter((q) => q[1].length).map(([k, l, t]) => `<div><b>${k}／${l.length}</b><span>${t}</span></div>`).join('')}<p>壞消息跌不下去，通常代表賣壓出得差不多；好消息漲不上去則相反。看的是標普 500 當天的反應，跌不到 0.5% 算沒有明顯跌。</p></div>` : ''
    return sec('消息與市場反應', '', sum + `<div class="evs">${ev.map((e, i) => `<details class="ev"${i < 2 ? ' open' : ''}><summary><span class="tag">${esc(TAG[e.tag] ?? e.tag)}</span><span class="tt">${txt(e.title)}</span><span class="im ${impact(e)}">${txt(e.impact)}</span></summary><div class="evb"><div><h4>為什麼重要</h4>${prose(e.why)}<h4>處理</h4>${prose(e.action)}${e.react ? `<h4>${NEWS[e.news]}，${MOVED[e.moved]}</h4>${prose(e.react)}` : ''}${srcs(e.src)}</div><div><h4>經過</h4>${points(e.fact)}</div></div></details>`).join('')}</div>`, `<button type="button" class="link" data-all=".ev">全部展開</button>`)
      + (x.R.macro.plan?.length ? sec('對下週的影響', '', paras(x.R.macro.plan)) : '')
  }

  // ---- 大市 --------------------------------------------------------------------------------------------------------
  const RD = [['126', '半年'], ['252', '一年'], ['756', '三年']]
  const dayCut = (x, k, n) => { const e = dayEnd(x); return x.L.d[k].slice(Math.max(0, e + 1 - n), e + 1) }
  // 2001-2026, every trading day, members of that day; tested in the daily scanner project on 2026-12-25
  const AFTER = [['washout', '超跌：站上 20 日線的不到 20%', 566, 2.46, '+0.7 至 +3.1'], ['weak', '偏弱：站上 50 日線的少於 40%', 1289, 2.03, '+0.6 至 +2.5'], ['mixed', '中性：40% 至 65%', 2279, 0.29, '−1.3 至 −0.2'], ['strong', '強勢：多於 65%', 2946, 0.59, '−1.0 至 +0.4'], ['', '所有日子', 6514, 0.77, '']]
  // 2017-03 to 2026-11, weekly, nine checks (credit spreads only go back three years). SPY over the next 20 sessions:
  // [checks met, weeks, average, % that rose, % that closed more than 5% down on the way, worst]
  const SCORE = [['0 至 3 項', 108, 2.31, 71, 22, -16.1], ['4 至 6 項', 141, 0.31, 62, 21, -31], ['7 至 9 項', 252, 0.96, 71, 12, -29], ['所有週', 501, 1.07, 68, 17, -31]]
  const bars = (rows, { d = 2, u = '', max } = {}) => { const m = max ?? Math.max(...rows.map((r) => Math.abs(r.v)), 0.01), neg = rows.some((r) => r.v < 0); return `<div class="bars ${neg ? 'both' : ''}">${rows.map((r) => `<div class="br"><span>${esc(r.n)}</span><div><i class="${r.v < 0 ? 'neg' : ''}" style="width:${((neg ? 50 : 100) * Math.abs(r.v)) / m}%"></i></div><b>${sg(r.v, d)}${u}</b></div>`).join('')}</div>` }
  const movers = (list, k) => `<table class="mini"><tbody>${list.map((r) => `<tr><td><b>${r.s}</b> <span class="dimt">${esc(r.n)}</span></td><td class="n">${k === 'c' ? sg(r.c) : chg(r.w, 1)}</td></tr>`).join('')}</tbody></table>`

  T.market = (x) => {
    const { S, R, toc } = x, dr = App.ui('dr', '252'), n = +dr, has = x.L && dayEnd(x) > 60, days = has ? dayCut(x, 'd', n) : [], wk = S.week
    const seen = toc.weeks.filter((q) => q.w <= x.w && q.chk).slice(-26)
    const checks = `<div class="tw"><table class="chk"><thead><tr><th>條件</th><th>本週讀數</th><th class="n">近 ${seen.length} 週</th></tr></thead><tbody>${S.checks.map((c, i) => `<tr><td>${box(c.ok)} ${CHECK[c.id][0]}</td><td class="num">${CHECK[c.id][1](c)}</td><td class="n"><span class="run">${seen.map((q) => box(q.chk[i] === '1' ? 1 : q.chk[i] === '0' ? 0 : null, `${ymd(q.w)}：${q.chk[i] === '1' ? '符合' : q.chk[i] === '0' ? '不符合' : '沒有數據'}`)).join('')}</span></td></tr>`).join('')}</tbody></table></div>`
    const okline = past(x, 'ok', 156), g = S.grid
    return `${sec(`${zh.state[S.state]}：${num(S.now.p50, 0)}% 的成分股站上 50 日線`, `上週 ${num(S.w1.p50, 0)}%，四週前 ${num(S.w4.p50, 0)}%。${S.washWeek ? '本週出現超跌。' : S.wash ? `最近一次超跌是 ${ymd(S.wash)}。` : ''}${S.thrustWeek ? '本週出現市寬推力（十日內由很少股票上漲，變成大部分上漲）。' : ''}`, note(R?.notes?.breadth) + (has ? C.line({ x: days, h: 400, label: '站上均線的成分股比例與 SPY', panels: [{ share: 0.8, name: 'SPY', s: [{ n: 'SPY', v: dayCut(x, 'spy', n), c: GREY }] }, { share: 1.6, name: '標普 500 成分股站上均線的比例', lo: 0, hi: 100, axis: (v) => `${v}%`, fmt: (v) => `${num(v, 0)}%`, ref: [{ v: 20, n: '20' }, { v: 40, n: '40' }, { v: 65, n: '65' }], s: [{ n: '20 日線', v: dayCut(x, 'p20', n), c: S3, w: 1.2 }, { n: '200 日線', v: dayCut(x, 'p200', n), c: S2, w: 1.5 }, { n: '50 日線', v: dayCut(x, 'p50', n), c: S1, w: 2.4 }] }] }) + `<div class="legend"><span><i style="background:${S1}"></i>50 日線</span><span><i style="background:${S2}"></i>200 日線</span><span><i style="background:${S3}"></i>20 日線</span></div>` : ''), seg('dr', RD, dr))}
      ${sec('大市檢查表', `本週符合 ${passed(S).join('／')}。每一項只是比較兩個數字，不靠判斷。`, `<div class="two w73"><div>${checks}</div><div>${okline.filter((v) => !nil(v)).length > 20 ? `<h3>符合的項數，近三年</h3>${C.line({ x: weeksOf(x, 156), h: 170, right: 30, left: 26, label: '大市檢查表每週符合的項數', panels: [{ lo: 0, hi: 10, fmt: (v) => `${v}`, s: [{ n: '符合項數', v: okline, c: S1, w: 1.6, wash: true }] }] })}` : ''}<h3>項數多，之後會漲得多嗎？</h3><table class="mini ev0"><thead><tr><th>當週符合</th><th class="n">週數</th><th class="n">四週平均</th><th class="n">上漲機會</th><th class="n" data-tip="之後四週內，收市價曾經比當週低超過 5%">途中跌逾 5%</th><th class="n">最差</th></tr></thead><tbody>${SCORE.map(([a, b, c, d, e, f]) => `<tr><td>${a}</td><td class="n">${b}</td><td class="n">${pc(c)}</td><td class="n">${d}%</td><td class="n">${e}%</td><td class="n">${pc(f, 0)}</td></tr>`).join('')}</tbody></table><p class="fine">不會。符合最少的週多半已經跌了一段，之後反彈較大，但途中再跌超過 5% 的機會也接近兩倍，而且上漲機會一樣是 71%。最差的兩次都在 2020 年 2 月，當時的讀數並不差。所以項數少代表波動大，不代表該賣，也不代表穩賺。</p><p class="fine">SPY 2017 年 3 月至 2026 年 11 月，每週一次。不含信用利差一項，因為只有三年數據。</p></div></div>`)}
      ${sec('板塊內站上 20 日線的比例', '每格是一個板塊在該週收市時的百分比。最下面一行是 11 個板塊加總，700 以上偏強，400 以下偏弱。', `<div class="tw"><table class="grid"><thead><tr><th></th>${g.d.map((d, i) => `<th>${i % 3 === (g.d.length - 1) % 3 ? md(d) : ''}</th>`).join('')}</tr></thead><tbody>${[...g.rows].sort((a, b) => b.v.at(-1) - a.v.at(-1)).map((r) => `<tr><th>${r.zh}</th>${r.v.map((v, i) => `<td>${heat(v, v, `${r.zh}，${ymd(g.d[i])}：${v}%`)}</td>`).join('')}</tr>`).join('')}<tr class="tot"><th>總分</th>${g.score.map((v, i) => `<td>${heat(v / 11, v, `總分，${ymd(g.d[i])}：${v}`)}</td>`).join('')}</tr></tbody></table></div>`)}
      ${sec('指數裡面', `標普 500 的 ${wk.n} 檔成分股，${num(wk.up, 0)}% 上漲，${num(wk.beat, 0)}% 跑贏 SPY 的 ${pc(S.tick.SPY.w)}，中位數 ${pc(wk.median)}。`, `<div class="four">${wk.sectors.length ? `<div><h3>各板塊貢獻（百分點）</h3>${bars(wk.sectors.map((s) => ({ n: s.zh, v: s.c })))}</div><div><h3>拉升最多（百分點）</h3>${movers(wk.push, 'c')}<h3>拖累最多（百分點）</h3>${movers(wk.drag, 'c')}</div>` : ''}<div><h3>漲幅最大</h3>${movers(wk.best)}</div><div><h3>跌幅最大</h3>${movers(wk.worst)}</div></div>${wk.sectors.length ? '<p class="fine">貢獻用市值估算，和指數公司的正式數字會有小差距。</p>' : ''}`)}
      ${has ? sec('創新高與創新低', '每日創 52 週新高的檔數減去創新低的檔數。左邊是標普 500，右邊是市值 20 億美元以上、成交夠大的約 1,800 檔美股。', `<div class="two">${['net', 'wide'].map((k, i) => `<div><h3>${i ? '約 1,800 檔美股' : '標普 500'}</h3>${C.line({ x: days, h: 210, right: 44, label: i ? '全市場新高減新低' : '標普 500 新高減新低', panels: [{ zero: true, fmt: (v) => sg(v, 0), s: [{ n: '新高減新低', v: dayCut(x, k, n), bar: true, sign: true, c: S1 }, { n: '10 日平均', v: C.sma(dayCut(x, k, n), 10), c: S1, w: 1.6 }] }] })}</div>`).join('')}</div>`) + sec('領先股數目', '全部美股裡，通過領先股條件的檔數，加上 13 日與 63 日平均。數目跌穿長平均，代表能買的股票愈來愈少。', `${(() => { const e = dayEnd(x), all = x.L.d.n.slice(0, e + 1), a = C.ema(all, 13), b = C.ema(all, 63); return C.line({ x: days, h: 230, label: '領先股數目與平均', panels: [{ fmt: (v) => num(v, 0), s: [{ n: '領先股數目', v: all.slice(-n), c: GREY, w: 1.2 }, { n: '13 日平均', v: a.slice(-n), c: S1 }, { n: '63 日平均', v: b.slice(-n), c: S2 }] }] }) })()}<div class="legend"><span><i style="background:${GREY}"></i>每日數目</span><span><i style="background:${S1}"></i>13 日平均</span><span><i style="background:${S2}"></i>63 日平均</span></div>`) : ''}
      ${sec('這種市況之後，標普通常怎樣走', '2001 至 2026 年，每個交易日用當天的成分股計算。', `<div class="tw"><table class="mini wide"><thead><tr><th>當天狀態</th><th class="n">日數</th><th class="n">之後 20 日平均</th><th class="n">和平時相差（95% 區間）</th></tr></thead><tbody>${AFTER.map(([k, t, a, b, c]) => `<tr class="${k === S.state ? 'now' : ''}"><td>${t}${k === S.state ? '　<b>現在</b>' : ''}</td><td class="n">${num(a, 0)}</td><td class="n">${pc(b)}</td><td class="n">${c}</td></tr>`).join('')}</tbody></table></div><p class="fine">市場最差的時候，之後的平均回報反而較高，但途中的跌幅也較大。「中性」偏低主要來自 2001 至 2009 年。</p>`)}`
  }

  // ---- 輪動 -----------------------------------------------------------------------------------------------------------
  const quad = (k) => (k ? `<span class="qd ${k}">${zh.quad[k]}</span>` : '—')
  const strip = (h, d, name) => `<span class="strip">${h.map((v, i) => heat(nil(v) ? null : Math.min(100, v * 1.6), '', `${name}，${8 - i === 1 ? '本週' : `${7 - i} 週前`}：${nil(v) ? '沒有數據' : v + '%'}`)).join('')}</span>`
  const score = (v) => (nil(v) ? '<i class="hc na"></i>' : `<i class="hc ${v >= 0 ? 'pos' : 'min'} ${Math.abs(v) >= 9 ? 'hi' : ''}" style="--p:${Math.min(100, Math.abs(v) * 6.5).toFixed(0)}">${sg(v, 1)}</i>`)
  const GROUPS = [['sector', '板塊'], ['industry', '行業'], ['style', '風格'], ['factor', '因子'], ['country', '國家'], ['asset', '資產'], ['commod', '商品']], inG = (e, g) => e.g.split(' ').includes(g)

  // The stocks behind a row, from data/weeks/<week>.stocks.js. all: rank among every stock, idx: rank inside the index, m: marks (see detail() in calc.mjs)
  const stock = (r) => ({ s: r[0], ind: r[1], sec: r[2], w: r[3], w4: r[4], all: r[5], idx: r[6], off: r[7], m: r[8], pts: r[9], cap: r[10], wt: r[11] })
  const leads = (r, rank) => r[rank] >= 80 && (r.m & 7) === 7, has = (r, bit) => box(r.m & bit ? 1 : 0), firm = (r) => esc(WEEKLY.company?.[r.s] ?? ''), who = (r) => `<td><b>${r.s}</b><small>${firm(r)}</small></td><td class="nm x1">${firm(r)}</td>`
  const lacks = (r, rank) => [r[rank] < 80 && `三個月漲幅只勝過 ${r[rank]}%，要 80%`, !(r.m & 1) && (nil(r.off) ? '上市未滿一年，沒有 52 週高可以比' : `離 52 週高 ${pc(r.off, 1)}，要在 15% 以內`), !(r.m & 2) && '低於 21 日線', !(r.m & 4) && '低於 50 日線'].filter(Boolean).join('；') || '四個條件都符合'
  const some = (l, n) => l.slice(0, n).map((r) => r.s).join('、') + (l.length > n ? ` 等 ${l.length} 檔` : '')
  // an industry's count leaves out stocks listed for under three months; a theme's count has everything on its list
  const split = (l, every) => { const q = l.filter((r) => every || !nil(r.all)).sort((a, b) => (b.all ?? -1) - (a.all ?? -1)); return [q.filter((r) => leads(r, 'all')), q.filter((r) => !leads(r, 'all')), every ? [] : l.filter((r) => nil(r.all))] }
  const rest = (n) => (n ? `<button type="button" class="more" data-rest>再顯示其餘 ${n} 檔</button>` : '')
  /** An industry or a theme: which stocks are leaders, and what each of the others still lacks. */
  const members = (l, every) => {
    const [yes, no, young] = split(l, every), far = yes.length && yes.length + no.length > 24, row = (hide) => (r) => `<tr${hide ? ' class="rest"' : ''}>${who(r)}<td class="n">${chg(r.w, 1)}</td><td class="n x1">${chg(r.w4, 1)}</td><td class="n">${nil(r.all) ? `— ${box(0, '上市未滿三個月，還沒有排名')}` : `${r.all}% ${box(r.all >= 80 ? 1 : 0)}`}</td><td class="n">${pc(r.off, 1)} ${nil(r.off) ? box(0, '上市未滿一年，沒有 52 週高可以比') : has(r, 1)}</td><td class="m">${has(r, 2)}</td><td class="m">${has(r, 4)}</td></tr>`
    const head = (t, hide) => `<tr class="gr${hide ? ' rest' : ''}"><td colspan="8">${t}</td></tr>`
    return `<div class="tw"><table class="mini mem"><thead><tr><th>代號</th><th class="x1">公司</th><th class="n">一週</th><th class="n x1">四週</th><th class="n" data-tip="過去三個月的漲幅，勝過多少比例的美股。80% 以上才符合">三個月<wbr>漲幅勝過</th><th class="n" data-tip="不超過 15% 才符合">離 52 週高</th><th class="m"><span class="x1">高於 </span>21 日線</th><th class="m"><span class="x1">高於 </span>50 日線</th></tr></thead><tbody>${yes.length ? head(`<b>領先股 ${yes.length} 檔</b>，四個條件都符合`) + yes.map(row()).join('') : ''}${no.length ? head(yes.length ? `<b>其餘 ${no.length} 檔</b>，空心格是還沒達到的條件` : `<b>${no.length} 檔都還不是領先股</b>，空心格是還沒達到的條件`, far) + no.map(row(far)).join('') : ''}</tbody></table></div>${far ? rest(no.length) : ''}${young.length ? `<p class="fine">另有 ${young.length} 檔上市未滿三個月，不計算在內：${young.map((r) => `${r.s}（${firm(r)}）`).join('、')}。</p>` : ''}`
  }
  const memberTip = (l, every) => { const [yes, no] = split(l, every); return [yes.length ? `領先股：${some(yes, 14)}` : '沒有領先股', no.length && `其餘：${some(no, 8)}`].filter(Boolean).join('\n') }
  /** A sector ETF: everything it holds, largest first. */
  const holdings = (l, etf, zh, day) => {
    const q = [...l].sort((a, b) => (b.wt ?? -1) - (a.wt ?? -1) || (b.cap ?? -1) - (a.cap ?? -1)), size = (r) => (day ? r.wt : r.cap), n = q.length > 18 ? 15 : q.length
    return `<p class="lead2">${day ? `${etf} 持有 ${q.filter((r) => !nil(r.wt)).length} 檔，前五檔占 ${num(q.slice(0, 5).reduce((a, r) => a + (r.wt ?? 0), 0), 0)}%。比重截至 ${ymd(day)}，來自 State Street。` : `這一週沒有 ${etf} 的官方持股檔，改列標普 500 的 ${q.length} 檔${zh}股，按市值排。`}</p><div class="tw"><table class="mini mem"><thead><tr><th>代號</th><th class="x1">公司</th>${day ? '<th class="n">比重</th>' : '<th class="n" data-tip="按市值估算">占標普 500</th>'}<th class="n">一週</th><th class="n x1">四週</th><th class="n" data-tip="對標普 500 本週漲跌的貢獻，百分點">貢獻</th><th class="m"><span class="x1">高於 </span>20 日線</th><th class="m" data-tip="跟標普 500 和那斯達克 100 的成分股比。細分行業是跟全部美股比，所以有少數股票在兩邊的結果不同">領先股</th></tr></thead><tbody>${q.map((r, i) => `<tr${i >= n ? ' class="rest"' : ''}>${who(r)}<td class="n">${nil(size(r)) ? '—' : `${num(size(r), size(r) < 0.1 ? 2 : 1)}%`}</td><td class="n">${chg(r.w, 1)}</td><td class="n x1">${chg(r.w4, 1)}</td><td class="n">${nil(r.pts) ? '—' : sg(r.pts, 3)}</td><td class="m">${r.m & 16 ? box(null, '上市太短，還沒有 20 日線') : has(r, 8)}</td><td class="m">${nil(r.idx) ? box(null, '上市未滿三個月，不計算') : box(leads(r, 'idx') ? 1 : 0, lacks(r, 'idx'))}</td></tr>`).join('')}</tbody></table></div>${rest(q.length - n)}<p class="fine">領先股那一欄的空心格，指著或點一下會說明差在哪裡。${day ? '' : '名單用現在的板塊分類回推，後來離開指數的公司可能少列或歸錯板塊。'}</p>`
  }
  T.rotation = (x) => {
    const { S, R } = x, set = App.ui('rset', 'spdr'), pts = S.rrg.s.filter((p) => inG(p, set)), pick = App.ui('rpick', []).filter((s) => pts.some((p) => p.s === s)), et = new Map(S.etfs.map((e) => [e.s, e])), con = new Map(S.week.sectors.map((s) => [s.zh, s.c]))
    const names = `<div class="picks">${['lead', 'imp', 'weak', 'lag'].map((q) => { const l = pts.filter((p) => et.get(p.s)?.q === q); return l.length ? `<div><h3>${zh.quad[q]}</h3>${l.map((p) => `<button type="button" data-pick="${p.s}" aria-pressed="${pick.includes(p.s)}">${esc(p.n)}${et.get(p.s).q1 && et.get(p.s).q1 !== q ? `<small>上週${zh.quad[et.get(p.s).q1]}</small>` : ''}</button>`).join('')}</div>` : '' }).join('')}<p class="fine">點名字可以只看那幾個，尾巴會變成八週。</p></div>`
    const K = x.K, all = K?.rows.map(stock) ?? [], by = new Map(all.map((r) => [r.s, r])), inInd = (r) => all.filter((q) => q.ind === K.ind.indexOf(r.g)), inSec = (r) => all.filter((q) => q.sec === K.sec.indexOf(r.etf)), inThm = (r) => (K.themes[r.g] ?? []).map((s) => by.get(s)).filter(Boolean), open = (get, body, tip) => (K ? { key: (r) => r.etf ?? r.g, body: (r) => body(get(r), r), tip: (r) => tip(get(r), r) } : undefined)
    const heavy = (l, r) => `${[...l].sort((a, b) => (b.wt ?? b.cap ?? -1) - (a.wt ?? a.cap ?? -1)).slice(0, 6).map((q) => `${q.s}${nil(q.wt) ? '' : ` ${num(q.wt, 1)}%`}`).join('、')}${l.length > 6 ? `，共 ${l.length} 檔` : ''}`
    const sectors = table({ id: 'sec', inner: open(inSec, (l, r) => holdings(l, r.etf, r.g, K.hold), heavy), sort: 2, rows: S.sectors.map((s) => ({ ...s, e: et.get(s.etf), c: con.get(s.g) })), cols: [
      { t: '板塊', f: (r) => `<b>${r.g}</b> <span class="dimt">${r.etf}</span>`, v: (r) => r.g, up: 1 }, { t: '輪動', f: (r) => quad(r.e?.q), v: (r) => ['lag', 'weak', 'imp', 'lead'].indexOf(r.e?.q) }, { t: '一週', c: 'n', f: (r) => chg(r.e?.wp), v: (r) => r.e?.wp }, { t: '四週', c: 'n', tip: '含股息', f: (r) => chg(r.e?.w4), v: (r) => r.e?.w4 }, { t: '貢獻', c: 'n', tip: '對標普 500 本週漲跌的貢獻，百分點', f: (r) => (nil(r.c) ? '—' : sg(r.c)), v: (r) => r.c }, { t: '站上 20 日線', c: 'n', tip: '括號是上週', f: (r) => `${num(r.p20, 0)}% <span class="dimt">（${num(r.p20w, 0)}）</span>`, v: (r) => r.p20 }, { t: '領先股占比', c: 'n', tip: '括號是四週前', f: (r) => `<span data-tip="${r.n} 檔裡有 ${r.k} 檔${K && r.k ? `：${some(inSec(r).filter((q) => leads(q, 'idx')).sort((a, b) => (b.wt ?? b.cap) - (a.wt ?? a.cap)), 14)}` : ''}">${num(r.now, 0)}%</span> <span class="dimt">（${num(r.w4, 0)}）</span>`, v: (r) => r.now }, { t: '短線分數', c: 'n', f: (r) => score(r.e?.a[0]), v: (r) => r.e?.a[0] }, { t: '中線分數', c: 'n', f: (r) => score(r.e?.b[0]), v: (r) => r.e?.b[0] }] })
    return `${sec('板塊輪動圖', '每週一點，和 SPY 比較，尾巴是最近五週。通常順時針轉：改善、領先、轉弱、落後。', note(R?.notes?.rotation) + `<div class="rr">${C.rrg({ pts, dates: S.rrg.d, pick, h: 500, label: '輪動圖' })}${names}</div>`, seg('rset', [['spdr', '11 個板塊'], ['style', '風格'], ['broad', '大盤指數']], set))}
      ${sec('11 個板塊', K ? '點板塊名稱，看這個 ETF 持有哪些股票。' : '', sectors)}
      ${sec('細分行業', `每格是一週，顏色愈深，行業裡的領先股占比愈高。連續幾週都深，才算真的有資金在。${K ? '點行業名稱，看裡面是哪些股票。' : ''}`, block('ind', () => {
        const f = App.ui('indf', 'all'), keep = { all: () => true, hold: (r) => r.h.filter((v) => v >= 20).length >= 6, up: (r) => r.now - r.w4 >= 10, down: (r) => r.w4 - r.now >= 10 }[f], rows = S.industries.filter(keep)
        return `<div class="tools">${seg('indf', [['all', `全部 ${S.industries.length}`], ['hold', '近 8 週有 6 週強'], ['up', '比四週前強'], ['down', '比四週前弱']], f, 'ind')}</div>${rows.length ? table({ id: 'ind', inner: open(inInd, (l) => members(l), (l) => memberTip(l)), live: 'ind', sort: 2, limit: 18, unit: '個', rows, cols: [
          { t: '行業', f: (r) => App.both(r.g), v: (r) => r.g, up: 1 }, { t: '領先股', c: 'n', f: (r) => (K ? `<span data-tip="${esc(memberTip(inInd(r)))}">${r.k}／${r.n}</span>` : `${r.k}／${r.n}`), v: (r) => r.k }, { t: '占比', c: 'n', f: (r) => `${num(r.now, 0)}%`, v: (r) => r.now }, { t: '近 8 週', f: (r) => strip(r.h, null, r.g), v: (r) => r.h.reduce((a, b) => a + (b ?? 0), 0) }, { t: '比四週前', c: 'n', tip: '占比相差幾個百分點', f: (r) => sg(r.now - r.w4, 0), v: (r) => r.now - r.w4 }, { t: '站上 50 日線', c: 'n', f: (r) => `${num(r.p50, 0)}%`, v: (r) => r.p50 }, { t: '一週對大盤', c: 'n', tip: '等權重平均，減去全部股票的平均', f: (r) => chg(r.rel1, 1), v: (r) => r.rel1 }, { t: '四週對大盤', c: 'n', f: (r) => chg(r.rel4, 1), v: (r) => r.rel4 }] }) : none('這一週沒有符合的行業。')}`
      }))}
      ${sec('主題', `${K ? '點主題名稱，看全部成員。' : ''}名單可以在 scripts/config.json 改。`, table({ id: 'thm', inner: open(inThm, (l) => members(l, true), (l) => memberTip(l, true)), rows: S.themes, cols: [
        { t: '主題', f: (t) => App.both(t.g) }, { t: '領先股', c: 'n', f: (t) => (K ? `<span data-tip="${esc(memberTip(inThm(t), true))}">${t.k}／${t.n}</span>` : `${t.k}／${t.n}`) }, { t: '上週', c: 'n', f: (t) => t.k1 }, { t: '四週前', c: 'n', f: (t) => t.k4 }, { t: '一週對 SPY', c: 'n', f: (t) => chg(t.rel1, 1) }, { t: '四週對 SPY', c: 'n', f: (t) => chg(t.rel4, 1) }, { t: '哪幾檔', c: 'who', f: (t) => t.who.join(' ') || '<span class="dimt">沒有</span>' }] }))}
      ${sec('ETF 強弱分數', '短線看 8、16、32 個交易日，中線看 40、80、160 日，近的一段占一半。含股息。', block('etf', () => {
        const g = App.ui('eg', 'industry'), rows = S.etfs.filter((e) => inG(e, g)); return `<div class="tools">${seg('eg', GROUPS, g, 'etf')}</div>${table({ id: 'etf', live: 'etf', sort: 3, limit: 20, rows, mark: (r) => r.s === 'SPY', cols: [
          { t: 'ETF', f: (r) => `<b>${esc(r.n)}</b> <span class="dimt">${r.s}</span>`, v: (r) => r.n, up: 1 }, { t: '一週', c: 'n', f: (r) => chg(r.w, 1), v: (r) => r.w }, { t: '四週', c: 'n', f: (r) => chg(r.w4, 1), v: (r) => r.w4 }, { t: '短線，本週', c: 'n', f: (r) => score(r.a[0]), v: (r) => r.a[0] }, ...[1, 2, 3, 4].map((i) => ({ t: `${i} 週前`, c: 'n x2', f: (r) => score(r.a[i]), v: (r) => r.a[i] })), { t: '中線，本週', c: 'n', f: (r) => score(r.b[0]), v: (r) => r.b[0] }, { t: '四週前', c: 'n x2', f: (r) => score(r.b[4]), v: (r) => r.b[4] }, { t: '輪動', f: (r) => quad(r.q), v: (r) => ['lag', 'weak', 'imp', 'lead'].indexOf(r.q) }] })}`
      }) + (S.late.length ? `<p class="fine">${S.late.join('、')} 在 ${md(S.asof)} 沒有新價，分數用前一個價計算，或者沒有列出。</p>` : '') + '<p class="fine">強的之後不會特別跑贏：2015 至 2026 年，每週買分數最高的 3 個板塊、放空最低的 3 個，之後 20 日平均 −0.11%（95% 區間 −0.47 至 +0.32）。這些表用來看資金在哪裡，不能單獨當買賣訊號。</p>')}`
  }

  // ---- 領先股 ------------------------------------------------------------------------------------------------------------
  const PRE = { all: ['全部', () => true], top: ['三段都強', (r) => r.rs1 >= 93 && r.rs3 >= 93 && (r.rs6 ?? 0) >= 93 && r.adr >= 2.5], fresh: ['本週新入', (r) => r.wks === 1], stay: ['連續 8 週以上', (r) => r.wks >= 8], firm: ['比大盤抗跌', (r, S) => r.dd > S.spyDd], grow: ['營收年增 25% 以上', (r) => (r.rev ?? -1) >= 25], spx: ['標普 500 成分股', (r) => r.sp] }
  T.leaders = (x) => {
    const { S, R, toc } = x, fo = R?.focus ?? [], by = new Map(S.stocks.map((r) => [r.s, r]))
    return `${sec(`${S.stocks.length} 檔領先股`, `本週新入 ${S.fresh} 檔，跌出 ${S.gone.length} 檔。條件：三個月漲幅排在前 20%，離 52 週高不超過 15%，高於 21 日 EMA 和 50 日線。`, note(R?.notes?.leaders))}
      ${fo.length ? sec('這一週值得看的幾檔', '為什麼強，以及會出錯的地方。這是研究起點，不是買進建議。', `<div class="focus${fo.length % 3 ? ' pair' : ''}">${fo.map((f) => { const r = by.get(f.s); return `<article><h3>${esc(f.s)} <span>${esc(r?.n ?? '')}</span></h3>${r ? `<p class="dimt">${esc(r.i)}${toc.en?.[r.i] ? ` (${esc(toc.en[r.i])})` : ''}，本週 ${pc(r.w, 1)}，${r.wks === 1 ? '本週新入名單' : `連續 ${r.wks} 週在名單`}</p>` : ''}<p>${txt(f.why)}</p><p><b>風險</b>　${txt(f.risk)}</p>${srcs(f.src)}</article>` }).join('')}</div>`) : ''}
      ${sec('名單', '', block('led', () => {
        const f = App.ui('ledf', 'all'), g = App.ui('ledg', ''), q = App.ui('ledq', '').trim().toUpperCase(), rows = S.stocks.filter((r) => PRE[f][1](r, S) && (!g || r.i === g) && (!q || r.s.startsWith(q) || r.n.toUpperCase().includes(q))), cnt = new Map(); for (const r of S.stocks.filter((r) => PRE[f][1](r, S))) cnt.set(r.i, (cnt.get(r.i) ?? 0) + 1)
        const inds = [...cnt].sort((a, b) => b[1] - a[1])
        return `<div class="tools">${seg('ledf', Object.entries(PRE).map(([k, [t]]) => [k, t]), f, 'led')}</div><div class="tools"><label>行業 <select data-ui="ledg" data-live-of="led"><option value="">全部</option>${inds.map(([i, n]) => `<option value="${esc(i)}"${i === g ? ' selected' : ''}>${esc(i)}${toc.en?.[i] ? ` (${esc(toc.en[i])})` : ''}：${n}</option>`).join('')}</select></label><label>搜尋 <input type="search" data-ui="ledq" data-live-of="led" value="${esc(App.ui('ledq', ''))}" placeholder="代號或公司名"></label><button type="button" class="link" data-copy="${rows.map((r) => r.s).join(',')}">複製 ${rows.length} 個代號</button></div>
        ${rows.length ? table({ id: 'led', live: 'led', sort: 5, limit: 40, rows, cols: [
          { t: '代號', f: (r) => `<b>${r.s}</b>`, v: (r) => r.s, up: 1 }, { t: '公司', c: 'nm', f: (r) => esc(r.n) }, { t: '行業', f: (r) => `<span${toc.en?.[r.i] ? ` data-tip="${esc(toc.en[r.i])}"` : ''}>${esc(r.i)}</span>`, v: (r) => r.i, up: 1 }, { t: '收市', c: 'n', f: (r) => num(r.c), v: (r) => r.c }, { t: '一週', c: 'n', f: (r) => chg(r.w, 1), v: (r) => r.w }, { t: 'RS', c: 'n', tip: '一、三、六個月漲幅在全部美股的百分位，三個平均', f: (r) => `<b>${Math.floor(r.rs)}</b>`, v: (r) => r.rs }, { t: '1／3／6 月', c: 'n x1', f: (r) => `${r.rs1}／${r.rs3}／${r.rs6 ?? '—'}`, v: (r) => r.rs1 }, { t: '離高', c: 'n', tip: '離 52 週高', f: (r) => pc(r.off, 1), v: (r) => r.off }, { t: '三月最深回檔', c: 'n x1', tip: `同期 SPY 是 ${pc(S.spyDd, 1)}`, f: (r) => pc(r.dd, 0), v: (r) => r.dd }, { t: '日波幅', c: 'n x1', tip: '20 日平均的高低差', f: (r) => (r.adr < 1 ? `<span class="dimt" data-tip="波動這麼小，多數是已經有人出價收購">${num(r.adr, 1)}% ⓘ</span>` : `${num(r.adr, 1)}%`), v: (r) => r.adr }, { t: '成交額', c: 'n x1', tip: '三個月日均，百萬美元', f: (r) => num(r.dv, 0), v: (r) => r.dv }, { t: '連續', c: 'n', tip: '連續幾週在名單上，最多數到 26', f: (r) => (r.wks === 1 ? '<span class="chip add">新</span>' : `${r.wks} 週`), v: (r) => r.wks }, { t: '營收年增', c: 'n', tip: '最近一季對去年同季', f: (r) => (nil(r.rev) ? '—' : `<span data-tip="${r.q} 止的一季">${sg(r.rev, 0)}%</span>`), v: (r) => r.rev }] }) : none('沒有符合的股票。換一個條件試試。')}`
      }))}
      ${S.gone.length ? sec('本週跌出名單', '按一週跌幅排。', `<p class="gone">${S.gone.map((r) => `<span data-tip="${esc(`${r.n}，${r.i}`)}"><b>${r.s}</b> ${chg(r.w, 1)}</span>`).join('')}</p>`) : ''}`
  }

  // ---- 宏觀 ----------------------------------------------------------------------------------------------------------------
  const RW = [['52', '一年'], ['156', '三年'], ['522', '十年']]
  // t: title, how: how to read it, k: weekly series, ma: averages in weeks, d: decimals, u: unit, m: scale, ref: a line worth marking
  const MON = {
    信用與資金: [
      { t: '高收益債利差', how: '低評級公司債比公債多付的利率。拉高代表信用轉緊。', k: 'hy', u: '%' },
      { t: '投資級債利差', how: '好公司多付的利率。平時很穩，一動就要留意。', k: 'ig', u: '%' },
      { t: '新興市場低評級債利差', how: 'B 級以下的新興市場公司。反映美元資金緊不緊。', k: 'em', u: '%' },
      { t: '商業票據減聯邦基金利率', how: '大公司借三個月的錢，比政策利率貴多少。每月一點，突然拉高代表短期資金緊張。', k: 'cp' },
      { t: 'Fed 資產負債表（兆美元）', how: '往上是放水，往下是縮表。', k: 'walcl', m: 1e-3 },
      { t: '美元指數', how: '美元強，海外營收和商品通常受壓。', k: 'dxy', ma: [40], d: 1 },
    ],
    利率與通膨預期: [
      { t: '10 年減 2 年', how: '低於零是倒掛。倒掛後快速轉正，過去多出現在景氣轉弱前後。', k: 'curve', ref: [{ v: 0, n: '' }] },
      { t: '10 年期實質利率', how: '扣掉通膨預期後的利率。愈高，黃金和高估值股票愈吃力。', k: 'real10', u: '%' },
      { t: '10 年期通膨預期', how: '債市隱含的未來十年平均通膨。', k: 'be10', u: '%' },
      { t: '5 年期通膨預期', how: '同上，未來五年。', k: 'be5', u: '%' },
      { t: '通膨預期 ETF（RINF）', how: '10 週平均在 30 週平均之上，代表通膨預期在升溫。', k: 'rinf', ma: [10, 30] },
      { t: '長債對商品', how: 'TLT 除以 DBC。往上是怕衰退，往下是怕通膨。', k: 'bondcom', ma: [52] },
    ],
    風險胃納: [
      { t: '高波動股對低波動股', how: 'SPHB 除以 SPLV。往上是願意冒險，跌穿一年平均要小心。', k: 'beta', ma: [52] },
      { t: '市值加權對等權重', how: '標普 500 除以 RSP。往上代表漲勢集中在大型股。', k: 'conc', ma: [52] },
      { t: '故事股對績優股', how: 'ARKK 和 IPO 對 QUAL 和 VYM。往上是市場願意買夢想，往下是要看財報。', k: 'story', ma: [10, 40], d: 3 },
      { t: 'VIX 對三個月 VIX', how: '高於 1 代表眼前比之後更恐慌。', k: 'vixr', ref: [{ v: 1, n: '1' }] },
    ],
  }
  const monitor = (x, n) => ({ t, how, k, ma = [], d = 2, u = '', m = 1, ref }) => {
    const { L } = x; let dates, v, avg = []
    if (k === 'cp') { const e = L.cp?.m.findLastIndex((q) => q <= x.S.asof.slice(0, 7)) ?? -1; if (e < 6) return ''; const a = Math.max(0, e + 1 - Math.round(n / 4.345)); dates = L.cp.m.slice(a, e + 1).map((q) => q + '-01'); v = L.cp.v.slice(a, e + 1) } else {
      const full = k === 'vixr' ? L.v.vix.map((q, i) => (q && L.v.vix3m[i] ? q / L.v.vix3m[i] : null)) : (L.v[k] ?? []).map((q) => (nil(q) ? null : q * m)), first = full.findIndex((q) => !nil(q)); if (first < 0) return ''
      const a = Math.max(first, x.li + 1 - n), cut = (q) => q.slice(a, x.li + 1); dates = cut(L.w); v = cut(full); avg = ma.map((w, i) => ({ n: `${w} 週平均`, v: cut(C.sma(full, w)), c: [S2, S3][i], w: 1.5 }))
    }
    const now = v.findLast((q) => !nil(q)); if (nil(now)) return ''
    return `<figure><figcaption><h3>${t}</h3><p>${how}</p></figcaption>${C.line({ x: dates, h: 168, right: 48, left: 34, label: `${t}，現在 ${num(now, d)}${u}`, date: k === 'cp' ? (q) => `${q.slice(0, 4)} 年 ${+q.slice(5, 7)} 月` : ymd, panels: [{ ref, fmt: (q) => num(q, d) + u, s: [{ n: t, v, c: S1 }, ...avg] }] })}${avg.length ? `<div class="legend">${avg.map((q) => `<span><i style="background:${q.c}"></i>${q.n}</span>`).join('')}</div>` : ''}</figure>`
  }
  const range = (r) => `${num(+r / 100, 2)}–${num((+r + 25) / 100, 2)}`
  const fed = (x) => {
    const F = x.L?.fed ?? [], at = (w) => F.find((q) => q.w === w), now = at(x.w); if (!now) return none('沒有這一週的聯邦基金期貨價格。這組數據由 2026 年 10 月底開始存。')
    const ago = (k) => { const w = x.L.w[x.li - k]; return w ? at(w) : null }, one = ago(1), four = ago(4), next = now.m[0][0], pick = (f) => f?.m.find((q) => q[0] === next)?.[1], sets = [['現在', pick(now)], ['一週前', pick(one)], ['四週前', pick(four)]].filter((s) => s[1]), cols = [...new Set(sets.flatMap((s) => Object.keys(s[1])))].sort((a, b) => a - b), all = [...new Set(now.m.flatMap((q) => Object.keys(q[1])))].sort((a, b) => a - b)
    const mean = (o) => Object.entries(o).reduce((a, [r, p]) => a + (+r + 12.5) * p, 0) / Object.entries(o).reduce((a, [, p]) => a + p, 0) / 100, days = now.m.map((q) => q[0]), line = (f, n, c, w) => (f ? { n, c, w, v: days.map((d) => { const o = f.m.find((q) => q[0] === d)?.[1]; return o ? mean(o) : null }) } : null), cell = (v) => (nil(v) || v < 0.05 ? '<i class="hc na"></i>' : heat(v, num(v, v >= 99.95 ? 0 : 1)))
    const tab = (rows, first) => `<div class="tw"><table class="grid fed"><thead><tr><th>${first}</th>${rows.c.map((r) => `<th class="${+r === now.lo ? 'cur' : ''}">${range(r)}</th>`).join('')}</tr></thead><tbody>${rows.r.map(([n, o]) => `<tr><th>${n}</th>${rows.c.map((r) => `<td>${cell(o[r])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    return `<div class="two"><div><h3>下一次會議 ${ymd(next)} 的機率變化（%）</h3>${tab({ c: cols, r: sets }, '利率區間')}<h3>期貨隱含的利率路徑</h3>${C.line({ x: days.map(md), names: true, h: 200, right: 48, label: '期貨隱含的政策利率路徑', panels: [{ fmt: (v) => `${num(v)}%`, s: [line(four, '四週前', GREY, 1.5), line(one, '一週前', S2, 1.5), line(now, '現在', S1)].filter(Boolean) }] })}<div class="legend"><span><i style="background:${S1}"></i>現在</span><span><i style="background:${S2}"></i>一週前</span><span><i style="background:${GREY}"></i>四週前</span></div></div><div><h3>每次會議之後，利率落在各區間的機率（%）</h3>${tab({ c: all, r: now.m.map(([d, o]) => [ymd(d), o]) }, '會議')}<p class="fine">由聯邦基金期貨推算，算法和 CME FedWatch 相同，通常相差不到 0.2 個百分點。底線是現在的政策利率區間。</p></div></div>`
  }
  const CURVE = [['y3m', '3 月'], ['y2', '2 年'], ['y5', '5 年'], ['y7', '7 年'], ['y10', '10 年'], ['y20', '20 年'], ['y30', '30 年']]
  T.macro = (x) => {
    const { R, L } = x; if (!L || x.li < 0) return sec('宏觀', '', none('找不到 data/series.js 裡這一週的數據。'))
    const rw = App.ui('rw', '156'), at = (k) => CURVE.map(([s]) => L.v[s]?.[x.li - k] ?? null), nt = { 信用與資金: 'credit', 利率與通膨預期: 'rates', 風險胃納: 'risk' }, pc0 = L.pc, pe = pc0 ? pc0.d.findLastIndex((d) => d <= x.S.asof) : -1
    const put = pe > 20 ? [['e', '個股選擇權 Put/Call', '近一年每日。高是恐慌，低是自滿，看 10 日平均。'], ['t', '全部選擇權 Put/Call', '近一年每日。包含指數選擇權，機構避險占較大比重。']].map(([k, t, how]) => `<figure><figcaption><h3>${t}</h3><p>${how}</p></figcaption>${C.line({ x: pc0.d.slice(0, pe + 1).slice(-252), h: 168, right: 48, left: 34, label: t, panels: [{ fmt: (v) => num(v), s: [{ n: '每日', v: pc0[k].slice(0, pe + 1).slice(-252), c: GREY, w: 1 }, { n: '10 日平均', v: C.sma(pc0[k].slice(0, pe + 1), 10).slice(-252), c: S1 }] }] })}<div class="legend"><span><i style="background:${GREY}"></i>每日</span><span><i style="background:${S1}"></i>10 日平均</span></div></figure>`).join('') : ''
    return `${sec('Fed 會怎麼做', '', note(R?.notes?.rates) + fed(x))}
      ${sec('殖利率曲線', '', `<div class="two">${C.line({ x: CURVE.map((c) => c[1]), names: true, h: 230, right: 48, label: '美國公債殖利率曲線', panels: [{ fmt: (v) => `${num(v)}%`, s: [{ n: '一年前', v: at(52), c: GREY, w: 1.5, end: false }, { n: '四週前', v: at(4), c: S3, w: 1.5, end: false }, { n: '一週前', v: at(1), c: S2, w: 1.5, end: false }, { n: '現在', v: at(0), c: S1, w: 2.4 }] }] })}<div class="tw"><table class="mini wide"><thead><tr><th></th>${CURVE.map((c) => `<th class="n">${c[1]}</th>`).join('')}</tr></thead><tbody>${[['現在', 0, S1], ['一週前', 1, S2], ['四週前', 4, S3], ['一年前', 52, GREY]].map(([t, k, c]) => `<tr><td><i class="key" style="background:${c}"></i>${t}</td>${at(k).map((v) => `<td class="n">${num(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`)}
      ${Object.entries(MON).map(([g, list], i) => sec(g, '', (g === '利率與通膨預期' ? '' : note(R?.notes?.[nt[g]])) + `<div class="mon">${list.map(monitor(x, +rw)).join('')}${g === '風險胃納' ? put : ''}</div>`, i ? '' : seg('rw', RW, rw))).join('')}
      <p class="fine">信用利差只有近三年，因為 FRED 只公開這麼多。故事股一圖由 2024 年底開始。</p>`
  }

  // ---- 泡沫 ------------------------------------------------------------------------------------------------------------------
  const pips = (n) => `<span class="pips" data-tip="${n}／5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`
  const fri = (d) => { const t = new Date(d + 'T00:00:00Z'), w = t.getUTCDay(); t.setUTCDate(t.getUTCDate() + (w === 6 ? -1 : w === 0 ? -2 : 5 - w)); return t.toISOString().slice(0, 10) }
  T.bubble = (x) => {
    const { R, PR, toc } = x, it = R?.bubble?.items ?? [], norm = (s) => s.replace(/\s/g, ''), old = new Map((PR?.bubble?.items ?? []).map((q) => [norm(q.metric), q.score]))
    const all = new Map([...(toc.bubbleTrend ?? []).map((q) => [fri(q.date), q.score]), ...toc.weeks.filter((q) => !nil(q.bubble)).map((q) => [q.w, q.bubble])]), line = [...all].filter(([w]) => w <= x.w).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-60), wk = toc.weeks.filter((q) => q.w <= x.w && !nil(q.bubble)).slice(-20)
    const m = R?.metrics ?? {}, meta = (k) => m.meta?.[k], card = (t, k, body) => `<div><h3>${t}</h3>${meta(k) ? `<p class="hl"><b>${txt(meta(k).highlightNum)}</b> ${txt(meta(k).highlightLabel)}</p>` : ''}${body}${meta(k) ? `<div class="small">${points(meta(k).analysis)}</div>` : ''}</div>`
    const pair = (rows, a, b, f) => { const top = Math.max(...rows.flatMap((r) => [r.a ?? 0, r.b ?? 0])); return `<div class="legend"><span><i style="background:${GREY}"></i>${esc(a)}</span>${b ? `<span><i style="background:${S1}"></i>${esc(b)}</span>` : ''}</div><div class="pairs">${rows.map((r) => `<div class="pr"><span>${esc(r.n)}</span><div><i style="width:${(100 * r.a) / top}%;background:${b ? GREY : S1}"></i><b>${f(r.a)}</b></div>${b ? `<div><i style="width:${(100 * r.b) / top}%;background:${S1}"></i><b>${f(r.b)}</b></div>` : ''}</div>`).join('')}</div>` }
    if (!it.length) return sec('泡沫評分', '', none(R ? '這一週的舊週報沒有泡沫評分。' : NOREPORT))
    const total = it.reduce((a, q) => a + q.score, 0), was = PR?.bubble?.items?.length ? PR.bubble.items.reduce((a, q) => a + q.score, 0) : null
    return `${sec(`泡沫評分 ${total}／55${nil(was) ? '' : was === total ? '，和上週一樣' : `，比上週${total > was ? '高' : '低'} ${Math.abs(total - was)} 分`}`, '11 個項目，每項 0 至 5 分，分數愈高代表愈熱。評分由每週分析判斷。', note(R.bubble.conclusion) + C.line({ x: line.map((q) => q[0]), h: 200, right: 34, left: 28, label: '泡沫總分', panels: [{ lo: Math.min(20, ...line.map((q) => q[1])), hi: Math.max(45, ...line.map((q) => q[1])), fmt: (v) => `${v}`, s: [{ n: '泡沫總分', v: line.map((q) => q[1]), c: S1, wash: true }] }] }))}
      ${sec('每項分數的變化', '顏色愈深，分數愈高。', `<div class="tw"><table class="grid bub"><thead><tr><th></th>${wk.map((q) => `<th>${md(q.w)}</th>`).join('')}</tr></thead><tbody>${toc.bubbleItems.map((n, i) => `<tr><th>${esc(plain(n))}</th>${wk.map((q) => `<td>${heat(nil(q.items[i]) ? null : q.items[i] * 19, q.items[i], `${plain(n)}，${ymd(q.w)}：${q.items[i]} 分`, 'warm')}</td>`).join('')}</tr>`).join('')}<tr class="tot"><th>總分</th>${wk.map((q) => `<td><b>${q.bubble}</b></td>`).join('')}</tr></tbody></table></div>`)}
      ${sec('逐項說明', '', `<div class="items">${[...it].sort((a, b) => b.score - a.score).map((q) => { const o = old.get(norm(q.metric)); return `<div><h3>${txt(plain(q.metric))}</h3>${pips(q.score)}<span class="dimt">${nil(o) || o === q.score ? '' : `上週 ${o}`}</span>${points(q.desc)}</div>` }).join('')}</div>`)}
      ${m.capex || m.ipo || m.margin ? sec('AI 資金鏈', '', `<div class="three">${m.capex ? card('雲端資本支出（十億美元）', 'capex', pair(m.capex.rows.map((r) => ({ n: r.name, a: r.prior, b: r.proj })), m.capex.priorLabel, m.capex.projLabel, (v) => num(v, 0))) : ''}${m.ipo ? card('大型新股與未上市公司估值（十億美元）', 'ipo', pair([...m.ipo].sort((a, b) => b.value - a.value).map((r) => ({ n: r.name, a: r.value })), '估值', '', (v) => num(v, 0))) : ''}${m.margin ? card('NVIDIA 毛利率（%）', 'margin', C.line({ x: m.margin.map((q) => q.quarter), names: true, h: 190, right: 46, left: 30, label: 'NVIDIA 毛利率', panels: [{ lo: Math.min(68, ...m.margin.map((q) => q.margin)), hi: Math.max(78, ...m.margin.map((q) => q.margin)), fmt: (v) => `${num(v, 1)}%`, s: [{ n: '毛利率', v: m.margin.map((q) => q.margin), c: S1 }] }] })) : ''}</div>`) : ''}`
  }

  // ---- 持倉 -------------------------------------------------------------------------------------------------------------------
  const KIND = ['add', 'hold', 'trim', 'watch'], rule = (h, k) => (h[k] ? { m: h.ticker, ...h[k] } : null), says = (c, own) => `${c.m === own ? '' : (App.METRIC[c.m] ?? `${c.m} `)}${App.OPS[c.op]} ${App.level(c.m, c.v)}`
  const gapCell = (S, h, k) => { const c = rule(h, k), j = c && judge(S, c); if (!c) return '<span class="dimt">—</span>'; return `${says(c, h.ticker)}<small>${j ? (j.met ? (k === 'stop' ? '已觸發' : '已達到') : `還差 ${j.gap}`) : ''}</small>` }
  T.holdings = (x) => {
    const { S, R, toc } = x, H = [...(R?.portfolio?.[0]?.holdings ?? [])].sort((a, b) => KIND.indexOf(a.kind) - KIND.indexOf(b.kind)), nm = new Map(toc.watch.map((w) => [w.t, w.n])), rest = toc.watch.filter((w) => !H.some((h) => h.ticker === w.t) && S.tick[w.t])
    const price = (t, d = 2) => (S.tick[t] ? num(S.tick[t].c, d) : '—'), near = H.map((h) => ({ h, j: judge(S, rule(h, 'stop')) })).filter((q) => q.j && !q.j.met && q.j.far < 2).sort((a, b) => a.j.far - b.j.far)
    const chart = (t, h) => { const k = S.tick[t]?.k; if (!k) return ''; const ends = S.grid.d, d = x.L ? weeksOf(x, k.length) : k.map((_, i) => ends[ends.length - k.length + i] ?? ''), own = (q) => (q && (!q.m || q.m === t) ? q.v : null); return C.candles({ d, o: k.map((q) => q?.[0] ?? null), h: k.map((q) => q?.[1] ?? null), l: k.map((q) => q?.[2] ?? null), c: k.map((q) => q?.[3] ?? null), weekly: true, H: 250, label: `${t} 週線`, lines: [{ n: '10 週平均', v: S.tick[t].m10, c: S1 }, { n: '40 週平均', v: S.tick[t].m40, c: S2 }], levels: [own(h?.stop) && { p: h.stop.v, t: '失效', k: 'stop' }, own(h?.add) && { p: h.add.v, t: '加碼', k: 'add' }].filter(Boolean) }) }
    const body = (h) => `<div class="hd"><dl>${[['現況', h.status], ['處理', h.action], ['本週走勢', h.trigger], ['風險', h.risk], ['失效', h.invalid], ['留意', h.watch]].filter((q) => q[1]).map(([a, b]) => `<dt>${a}</dt><dd>${prose(b)}</dd>`).join('')}</dl><div>${chart(h.ticker, h)}<div class="legend"><span><i style="background:${S1}"></i>10 週平均</span><span><i style="background:${S2}"></i>40 週平均</span></div></div></div>`
    const row = (t, h) => { const k = S.tick[t], j = h && judge(S, rule(h, 'stop')); return `<summary><span class="sy"><b>${esc(t)}</b><small>${esc(nm.get(t) ?? '')}</small></span><span class="kd">${h?.kind ? `<span class="chip ${h.kind}">${zh.kind[h.kind]}</span>` : ''}</span><span class="n">${price(t)}</span><span class="n">${chg(k?.w)}${k?.from ? `<sup data-tip="沒有 ${md(S.prev)} 的收市價，由 ${md(k.from)} 起計">*</sup>` : ''}</span><span class="n x1">${chg(k?.w4)}</span><span class="x1">${k ? C.spark(yearLine(k), { w: 84 }) : ''}</span>${h ? `<span class="gp ${j && !j.met && j.far < 2 ? 'close' : ''}">${gapCell(S, h, 'stop')}</span><span class="gp x1">${gapCell(S, h, 'add')}</span><span class="ac">${txt(h.action)}</span>` : `<span class="n x1">${num(k?.ma50)}</span><span class="n x1">${num(k?.ma200)}</span><span class="n ac">${pc(k?.off, 1)}</span>`}</summary>` }
    const typed = H.some((h) => h.kind), hasRule = H.some((h) => h.stop)
    const others = rest.length ? sec(H.length ? '只觀察' : '價格表現', '名單在 data/watchlist.json。加了代號，下一次掃描就會有數字。', `<div class="hold watch"><div class="hh"><span>代號</span><span></span><span class="n">收市</span><span class="n">一週</span><span class="n x1">四週</span><span class="x1">近一年</span><span class="n x1">50 日線</span><span class="n x1">200 日線</span><span class="n ac">離 52 週高</span></div>${rest.map((w) => `<details class="hr">${row(w.t)}<div class="hd one">${chart(w.t)}</div></details>`).join('')}</div>`) : ''
    if (!H.length) return sec('持倉', '', none(R ? '這一週的舊週報沒有持倉分析。' : NOREPORT)) + others
    return `${sec('持倉', typed ? KIND.map((k) => [k, H.filter((h) => h.kind === k)]).filter((q) => q[1].length).map(([k, l]) => `${zh.kind[k]} ${l.map((h) => h.ticker).join('、')}`).join('；') + '。' : '', (near.length ? `<p class="alert"><b>離失效線不到 2%：</b>${near.map((q) => `${q.h.ticker}（還差 ${q.j.gap}）`).join('、')}</p>` : '') + `<div class="hold ${hasRule ? '' : 'plain'}"><div class="hh"><span>代號</span><span></span><span class="n">收市</span><span class="n">一週</span><span class="n x1">四週</span><span class="x1">近一年</span><span>失效線</span><span class="x1">加碼線</span><span class="ac">處理</span></div>${H.map((h) => `<details class="hr">${row(h.ticker, h)}${body(h)}</details>`).join('')}</div>`, `<button type="button" class="link" data-all=".hold .hr">全部展開</button>`)}
      ${others}`
  }

  // ---- 計劃 ------------------------------------------------------------------------------------------------------------------------
  const SIDE = { bull: ['偏多', 'up'], warn: ['中性', 'warn'], bear: ['偏空', 'down'] }, ACT = { buy: '買進', sell: '賣出', hold: '持有', risk: '風險', rotate: '輪動' }
  T.plan = (x) => {
    const { S, R, PR } = x, p = R?.tradingPlan; if (!p?.scenarios?.length) return sec('下週計劃', '', none(R ? '這一週的舊週報沒有計劃。' : NOREPORT))
    const done = App.ui(`done-${x.w}`, []), g = R.metrics?.gamma, o = p.lastWeekOutcome, spot = S.tick.SPY.c
    const board = (list) => list.map((c) => { const j = c.m ? judge(S, c) : null; return `<tr><td>${chip(SIDE[c.side][0], SIDE[c.side][1])}</td><td>${txt(c.text)}</td><td class="n">${j ? App.level(c.m, j.now) : ''}</td><td class="n">${j ? (j.met ? '<b>已成立</b>' : `還差 ${j.gap}`) : '<span class="dimt">自行判斷</span>'}</td></tr>` }).join('')
    const last = [...(PR?.portfolio?.[0]?.holdings ?? []).flatMap((h) => ['stop', 'add'].map((k) => [k, h, rule(h, k)])).filter((q) => q[2]).map(([k, h, c]) => ({ t: `${h.ticker} ${k === 'stop' ? '失效線' : '加碼線'}：${says(c, h.ticker)}`, m: c.m, j: judge(S, c) })), ...(PR?.triggers ?? []).filter((c) => c.m).map((c) => ({ t: c.text, m: c.m, j: judge(S, c) }))].filter((q) => q.j)
    const turn = p.turningPoints, levelsNow = levels(x)
    return `${sec('三種走勢', '機率加起來是 100%。', `<div class="scen">${p.scenarios.map((s) => `<article class="${s.active ? 'on' : ''}"><header><b>${s.prob}%</b>${chip(SIDE[s.tone]?.[0], SIDE[s.tone]?.[1])}${s.active ? '<span class="chip on">最可能</span>' : ''}</header><h3>${txt(s.title.replace(/^劇本.[:：]\s*/, ''))}</h3>${prose(s.narrative)}<h4>怎麼做</h4>${prose(s.action)}</article>`).join('')}</div>`)}
      ${sec('要做的事', '做完可以打勾，只記在這個瀏覽器。', `<ul class="todo">${(p.actions ?? []).map((a, i) => `<li><label><input type="checkbox" data-done="${x.w}" data-i="${i}"${done.includes(i) ? ' checked' : ''}><span><b>${ACT[a.type] ?? ''}</b>${txt(a.text)}</span></label></li>`).join('')}</ul>`)}
      ${R.triggers?.length ? sec('改變看法的條件', '用這一週收市價核對。', `<div class="tw"><table class="trig"><thead><tr><th></th><th>條件</th><th class="n">現在</th><th class="n">狀態</th></tr></thead><tbody>${board([...R.triggers].sort((a, b) => (a.side === b.side ? 0 : a.side === 'bull' ? -1 : 1)))}</tbody></table></div>`) : turn ? sec('改變看法的條件', '', `<div class="two">${['bull', 'bear'].map((k) => `<div><h3>${k === 'bull' ? '轉為偏多' : '轉為偏空'}</h3>${(turn[k] ?? []).map((q) => `<p><b>${txt(q.bold)}</b>${txt(q.text)}</p>`).join('')}</div>`).join('')}</div>`) : ''}
      ${sec('價位', `SPY 收 ${num(spot)}。`, `<div class="two w73"><div class="tw"><table class="lvls"><tbody>${[...levelsNow, { p: spot, t: '現價', now: 1 }].sort((a, b) => b.p - a.p).map((l) => `<tr class="${l.now ? 'now' : ''}"><td class="n"><b>${num(l.p, l.p % 1 ? 1 : 0)}</b></td><td>${txt(l.t)}</td><td class="n">${l.now ? '' : pc(100 * (l.p / spot - 1), 1)}</td></tr>`).join('')}</tbody></table></div>${g ? `<div><h3>選擇權 Gamma</h3><p class="fine">${txt(g.asOf)}</p><div class="gm">${prose(g.note)}</div></div>` : '<div></div>'}</div>`)}
      ${R.calendar?.length ? sec('行事曆', '', calendar(R)) : ''}
      ${o || last.length ? sec('上週的判斷對不對', '', (o ? `<div class="outc"><p><span class="chip ${o.hit ? 'add' : 'trim'}">${o.hit ? '應驗' : '沒有應驗'}</span> <b>${txt(o.scenarioTitle)}</b></p>${prose(o.note)}</div>` : '') + (last.length ? `<h3>上週寫下的條件</h3><div class="tw"><table class="mini wide"><tbody>${last.map((q) => `<tr><td>${txt(q.t)}</td><td class="n">現在 ${App.level(q.m, q.j.now)}</td><td class="n">${q.j.met ? '<b>收市時成立</b>' : q.j.ever ? '週內成立過，收市時不成立' : '沒有觸發'}</td></tr>`).join('')}</tbody></table></div>` : '')) : ''}`
  }

  // ---- 歷史 ----------------------------------------------------------------------------------------------------------------------------
  T.history = (x) => {
    const W = x.toc.weeks, sv = x.L ? new Map(x.L.w.map((w, i) => [w, x.L.v.spy[i]])) : new Map(), next = (w) => { const i = x.L?.w.indexOf(w) ?? -1; return i >= 0 && x.L.w[i + 1] ? 100 * (x.L.v.spy[i + 1] / sv.get(w) - 1) : null }
    // the call made in week i is judged by the report of week i + 1
    const calls = W.map((q, i) => ({ q, out: W[i + 1]?.out ?? null, nx: next(q.w) })), judged = calls.filter((c) => c.q.active && c.out), hits = judged.filter((c) => c.out.hit).length, avg = judged.length ? judged.reduce((a, c) => a + c.q.active.p, 0) / judged.length : 0
    const by = ['bull', 'warn', 'bear'].map((t) => { const l = judged.filter((c) => c.q.active.tone === t && !nil(c.nx)); return { t, n: l.length, hit: l.filter((c) => c.out.hit).length, up: l.filter((c) => c.nx > 0).length, m: l.length ? l.reduce((a, c) => a + c.nx, 0) / l.length : null } }).filter((r) => r.n)
    return `${sec('判斷的成績', `${judged.length} 次有結果，${hits} 次應驗（${judged.length ? num((100 * hits) / judged.length, 0) : '—'}%）。當時給「最可能」情境的機率平均是 ${num(avg, 0)}%。`, `<div class="tw"><table class="mini wide"><thead><tr><th>當時認為最可能</th><th class="n">次數</th><th class="n">應驗</th><th class="n">之後一週 SPY 上漲</th><th class="n">之後一週平均</th></tr></thead><tbody>${by.map((r) => `<tr><td>${SIDE[r.t][0]}</td><td class="n">${r.n}</td><td class="n">${r.hit}</td><td class="n">${r.up}</td><td class="n">${chg(r.m)}</td></tr>`).join('')}</tbody></table></div><p class="fine">應驗與否由下一週的週報自己判斷，標準不算嚴格。次數不多，只能當參考。</p>`)}
      ${sec('每一週', '點日期可以回到那一週。', `<div class="tw"><table class="hist"><thead><tr><th>週</th><th>重點</th><th>市況</th><th class="n">檢查</th><th class="n">泡沫</th><th class="n">SPY</th><th>最可能情境</th><th>結果</th><th class="n">下一週 SPY</th></tr></thead><tbody>${[...calls].reverse().map(({ q, out, nx }) => `<tr class="${q.w === x.w ? 'now' : ''}"><td><a href="#${q.w}/overview">${ymd(q.w)}</a></td><td class="hl">${txt(q.head || q.note || '')}${q.flag ? ' <span class="chip trim" data-tip="當時的週報有價格寫錯，圖表已用正確數字">原文有誤</span>' : ''}</td><td>${zh.state[q.state] ?? ''}</td><td class="n">${nil(q.ok) ? '' : `${q.ok}／${q.of}`}</td><td class="n">${q.bubble ?? ''}</td><td class="n">${chg(q.spy)}</td><td class="hl">${q.active ? `${chip(SIDE[q.active.tone][0], SIDE[q.active.tone][1])} ${q.active.p}%` : ''}</td><td>${out ? `<span class="${out.hit ? 'up' : 'down'}" data-tip="${txt(out.note)}">${out.hit ? '應驗' : '沒有應驗'}</span>` : ''}</td><td class="n">${nil(nx) ? '' : chg(nx)}</td></tr>`).join('')}</tbody></table></div>`)}`
  }
})()
