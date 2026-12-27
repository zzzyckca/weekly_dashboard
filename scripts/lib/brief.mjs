// The week in numbers, as text: what `scan` prints, and what the written analysis should be based on.
import * as D from './store.mjs'
import { judge } from './cond.mjs'
import '../../assets/plan.js'

const sg = (x, d = 2) => (x === null || x === undefined ? '—' : `${x > 0 ? '+' : ''}${x.toFixed(d)}`), pc = (x, d = 2) => (x === null || x === undefined ? '—' : `${sg(x, d)}%`)
const Q = { lead: '領先', weak: '轉弱', lag: '落後', imp: '改善' }, STATE = { washout: '洗盤（高過20日線的不到20%）', weak: '弱（高過50日線的少於40%）', mixed: '中性（40%至65%）', strong: '強（多於65%）' }
const CHECK = { trend: 'SPY高過50日線且50日線高過200日線', indices: 'SPY/QQQ/IWM/RSP至少三個高過50日線', breadth: '過半成分股高過50日線', breadthUp: '市寬比四週前好', highs: '本週新高多過新低', leaders: '領先股比四週前多', follow: '上週創新高的股票本週續升', risk: '高Beta對低波動高過10週平均', credit: '高收益利差低過四週前', vix: 'VIX低過20且低過VIX3M' }
export const cond = (c) => `${c.m} ${c.op} ${c.v}`

/** The leaders that wait for a buy point, for a watchlist on TradingView: [{name: of a section, l: symbols with their exchange}, ...], the strongest first. A stock is only in the first section that fits. */
export const waiting = (s) => {
  const seen = new Set(), pick = (name, k) => ({ name, l: s.stocks.filter((r) => Plan.ready[k](r.av) && !Plan.ready.turn(r.av) === (k !== 'turn') && !seen.has(r.s)).map((r) => (seen.add(r.s), `${r.x ? `${r.x}:` : ''}${r.s.replace('-', '.')}`)) })
  return [pick('均線密集', 'tight'), pick('回到均線', 'back'), pick('剛出現買點', 'turn')].filter((q) => q.l.length)
}

export const brief = (w) => {
  const s = D.tryLoad(D.scanPath(w)); if (!s) throw new Error(`還沒有 ${w} 的掃描，先執行 node scripts/weekly.mjs scan`)
  const list = D.weekList(), prev = list[list.indexOf(w) - 1], told = list.filter((x) => x < w && D.tryLoad(D.reportPath(x))).at(-1), old = told ? D.tryLoad(D.reportPath(told)) : null, out = [], p = (...x) => out.push(x.join('')), T = s.tick, k = T.SPY
  p(`===== ${w} 這一週的數字（${s.prev} 收市對 ${s.asof} 收市，${s.days.length} 個交易日）=====`)
  p(`\n[指數] `, ['SPY', 'QQQ', 'DIA', 'IWM', 'RSP', 'SOXX'].filter((x) => T[x]).map((x) => `${x} ${T[x].c} ${pc(T[x].w)}`).join('、'))
  p(`SPY 週高 ${k.h}、週低 ${k.l}，每日收市 ${k.dc.join(' / ')}；20日線 ${k.ma20}、50日線 ${k.ma50}、100日線 ${k.ma100}、200日線 ${k.ma200}；離52週高 ${pc(k.off, 1)}；日均成交是前50日的 ${Math.round(100 * s.vol)}%`)
  if (T.QQQ) p(`QQQ 週高 ${T.QQQ.h}、週低 ${T.QQQ.l}；20日線 ${T.QQQ.ma20}、50日線 ${T.QQQ.ma50}、100日線 ${T.QQQ.ma100}、200日線 ${T.QQQ.ma200}`)
  for (const [x, all] of Object.entries(D.loadDays())) {
    const l = all.filter((r) => r[0] <= s.asof), { w4, w1, w0 } = Volume.weeks(l, w), side = ([a, , b]) => (T[x].c > b ? '價值區上方' : T[x].c < a ? '價值區下方' : '價值區內')
    const m = Volume.weekMean(l, 30).week, was = m.findLast((_, i) => Volume.weekOf(l[i]) < Volume.weekOf(l.at(-1))); if (m.at(-1)) p(`${x} 30週線 ${m.at(-1).toFixed(2)}（上週 ${was ? was.toFixed(2) : '—'}），收市在它${T[x].c >= m.at(-1) ? '之上' : '之下'}`)
    p(`${x} 成交量分布，VAL／POC／VAH：`, [['六個月', l.slice(-130)], ['四週', w4], ['這一週', w1], ['上一週', w0]].filter((q) => q[1]?.length).map(([n, q]) => { const { va } = Volume.at(q, Volume.stepFor(q.length)); return `${n} ${va.join('／')}（收市在${side(va)}）` }).join('、'))
  }
  p(`[板塊，價格漲跌] `, s.etfs.filter((e) => /spdr/.test(e.g)).sort((a, b) => b.wp - a.wp).map((e) => `${e.s} ${e.n} ${pc(e.wp)}`).join('、'))
  p(`[對標普貢獻，百分點，以市值估算] `, s.week.sectors.map((x) => `${x.zh} ${sg(x.c)}`).join('、'), `；拉升 ${s.week.push.map((x) => `${x.s} ${sg(x.c)}`).join('、')}；拖累 ${s.week.drag.map((x) => `${x.s} ${sg(x.c)}`).join('、')}`)
  p(`[成分股] ${s.week.up}% 上漲、${s.week.beat}% 跑贏 SPY、中位數 ${pc(s.week.median)}；升最多 ${s.week.best.slice(0, 5).map((x) => `${x.s} ${pc(x.w, 1)}`).join('、')}；跌最多 ${s.week.worst.slice(0, 5).map((x) => `${x.s} ${pc(x.w, 1)}`).join('、')}`)
  const r = (n) => `${s.now[n]}（上週 ${s.w1[n]}、四週前 ${s.w4[n]}）`
  p(`\n[市寬] ${STATE[s.state]}。高過20日線 ${r('p20')}%；50日線 ${r('p50')}%；200日線 ${r('p200')}%；板塊分數 ${r('score')}；領先股佔 ${r('lead')}%；最近一次洗盤 ${s.wash ?? '一年內沒有'}、市寬推力 ${s.thrust ?? '一年內沒有'}`)
  p(`[大市檢查表] ${s.checks.filter((x) => x.ok).length}/${s.checks.filter((x) => x.ok !== null).length}：`, s.checks.map((x) => `${x.ok === null ? '？' : x.ok ? '✓' : '✗'}${CHECK[x.id]}（${x.id === 'trend' ? `${x.x} / ${x.y} / ${x.z}` : x.id === 'follow' ? `${x.n} 檔，${x.up}% 續升，中位數 ${pc(x.x)}` : `${x.x} 對 ${x.y}`}）`).join('；'))
  p(`[板塊內高過20日線] `, s.sectors.slice().sort((a, b) => b.p20 - a.p20).map((x) => `${x.g} ${x.p20}（上週 ${x.p20w}）領先股 ${x.k}/${x.n}`).join('、'))
  const spdr = s.rrg.s.filter((x) => /spdr/.test(x.g)); p(`[輪動圖，週線] `, spdr.map((x) => { const e = s.etfs.find((q) => q.s === x.s), v = x.p.at(-1); return `${x.n} ${v[0].toFixed(1)}/${v[1].toFixed(1)} ${Q[e.q]}${e.q1 !== e.q ? `（上週${Q[e.q1]}）` : ''}` }).join('、'))
  const top = (g, key, n, d) => s.etfs.filter((e) => e.g.split(' ').includes(g) && e[key][0] !== null).sort((a, b) => d * (b[key][0] - a[key][0])).slice(0, n).map((e) => `${e.n} ${e[key][0]}`).join('、')
  for (const [g, n] of [['industry', '行業'], ['style', '風格'], ['country', '國家'], ['commod', '商品']]) p(`[強弱分數 ${n}] 短線最強 ${top(g, 'a', 4, 1)}；最弱 ${top(g, 'a', 4, -1)}；中線最強 ${top(g, 'b', 3, 1)}；最弱 ${top(g, 'b', 3, -1)}`)
  if (s.unpaid?.length) p(`[可能漏了派息] 去年這時有派息，今年 Yahoo 還沒有記錄：${s.unpaid.map((k) => `${k} ${s.etfs.find((e) => e.s === k)?.n ?? ''}`.trim()).join('、')}`)
  p(`[細分行業領先股最多] `, s.industries.slice(0, 8).map((x) => `${x.g} ${x.k}/${x.n}（四週前 ${x.w4}%，近8週 ${x.h.join('-')}）`).join('、'))
  p(`[主題] `, s.themes.map((x) => `${x.g} ${x.k}/${x.n}（四週前 ${x.k4}）`).join('、'))
  const strict = s.stocks.filter((x) => x.rs1 >= 93 && x.rs3 >= 93 && (x.rs6 ?? 0) >= 93 && x.adr >= 2.5)
  p(`[領先股] 共 ${s.stocks.length} 檔，本週新入 ${s.fresh}、跌出 ${s.gone.length}；三段RS都≥93且日波幅≥2.5%的 ${strict.length} 檔：${strict.slice(0, 25).map((x) => `${x.s}(${x.i}${x.wks === 1 ? '，新' : ''})`).join('、')}`)
  const near = (k) => { const l = s.stocks.filter((x) => Plan.ready[k](x.av)); return `${l.length} 檔${l.length ? `：${l.slice(0, 30).map((x) => x.s).join('、')}` : ''}` }; if (s.stocks.some((x) => x.av)) p(`[領先股裡可以等的買點] ${s.asof} 出現買點（盤中跌到均線，收市站回上面）${near('turn')}；均線密集（10、20、50 日線相距 1 個日波幅以內，收市就在旁邊）${near('tight')}；三條均線排好、價格回到均線旁邊 ${near('back')}`)
  if (s.earn) { // Nasdaq's calendar, some seven weeks ahead
    const at = new Map(Object.entries(s.earn.d).flatMap(([d, l]) => l.split(' ').map((q) => [q.replace(/[<>]$/, ''), d + (/<$/.test(q) ? ' 盤前' : />$/.test(q) ? ' 盤後' : '')]))), soon = (d) => Date.parse(d.slice(0, 10)) - Date.parse(s.asof) <= 14 * 864e5, list = (l) => l.filter((k) => at.has(k)).sort((a, b) => (at.get(a) < at.get(b) ? -1 : 1)).map((k) => `${k} ${at.get(k)}`).join('、') || '沒有'
    p(`[財報日，Nasdaq 日曆的預計，查得到 ${s.earn.to} 為止] 觀察名單：${list(Object.keys(s.tick))}；兩週內要公布的領先股：${list(s.stocks.map((x) => x.s).filter((k) => at.has(k) && soon(at.get(k))))}`)
  }
  const R = s.read; p(`\n[利率與信用] `, [['10Y', '10年期'], ['2Y', '2年期'], ['30Y', '30年期'], ['REAL10', '10年期實質'], ['HY', '高收益利差'], ['IG', '投資級利差'], ['VIX', 'VIX'], ['VIX3M', 'VIX3M'], ['DXY', '美元指數'], ['BRENT', '布蘭特'], ['BTC', '比特幣']].filter((x) => R[x[0]]).map(([a, n]) => `${n} ${R[a][0]}（上週 ${R[a][1]}、四週前 ${R[a][2]}${R[a][3] !== s.asof ? `，資料到 ${R[a][3].slice(5)}` : ''}）`).join('、'))
  const ser = D.loadSeries(), f = ser?.fed?.find((x) => x.w === w), f1 = ser?.fed?.find((x) => x.w === prev); if (f) p(`[Fed 會議機率，用聯邦基金期貨計，現時 ${f.lo}-${f.lo + 25}] `, f.m.slice(0, 4).map(([d, o]) => `${d}：${Object.entries(o).map(([a, b]) => `${a}-${+a + 25} ${b}%`).join('、')}`).join('；'), f1 ? `；上週 ${f1.m[0][0]}：${Object.entries(f1.m[0][1]).map(([a, b]) => `${a}-${+a + 25} ${b}%`).join('、')}` : '')
  if (ser?.pc) { const a = ser.pc.e.slice(-10), b = ser.pc.t.slice(-10), m = (x) => (x.reduce((q, y) => q + y, 0) / x.length).toFixed(2); p(`[Put/Call] ${ser.pc.d.at(-1)}：個股 ${ser.pc.e.at(-1)}（10日平均 ${m(a)}）、全部 ${ser.pc.t.at(-1)}（10日平均 ${m(b)}）`) }
  const watch = D.loadWatch().tickers; p(`\n[觀察名單] 代號 收市 本週 四週 | 週高 週低 | 50日線 30週線 200日線 | 六個月成交量分布 VAL／POC／VAH | 離52週高 | 強弱短/中`)
  const ch = D.tryLoad(D.chartsPath(w)), drawn = (t) => { const e = ch?.s[t]; return e ? [Volume.weekMean(Volume.unpack(e, ch.d), 30).week.at(-1)?.toFixed(2), e.p && Volume.profile(e.p[0], e.p[1], e.p.slice(5), e.p.slice(2, 5)).va.join('／')] : [] } // what the watchlist draws
  for (const x of watch) { const t = T[x.t]; p(`${x.t} `, t ? `${t.c} ${pc(t.w)}${t.from ? `（由 ${t.from} 起計）` : ''} ${pc(t.w4)} | ${t.h} ${t.l} | ${t.ma50 ?? '—'} ${drawn(x.t)[0] ?? '—'} ${t.ma200 ?? '—'} | ${drawn(x.t)[1] ?? '—'} | ${pc(t.off, 1)} | ${t.a ?? '—'}/${t.b ?? '—'} | 每日收市 ${t.dc.map((v) => v ?? '—').join(' ')}` : '這次取不到價') }
  if (old) {
    p(`\n[上一份週報（${told}）寫下的條件，用 ${s.asof} 收市價核對]`)
    const sc = old.tradingPlan?.scenarios?.find((x) => x.active); if (sc) p(`當時最可能的情境：${sc.title}（${sc.prob}%）`)
    for (const h of old.portfolio?.[0]?.holdings ?? []) for (const [n, c] of [['失效', h.stop], ['加碼', h.add]]) { if (!c) continue; const j = judge(s, { m: h.ticker, ...c }); if (j) p(`${h.ticker} ${n}線 ${cond({ m: h.ticker, ...c })}：${j.met ? '收市時成立' : j.ever ? '週內成立過，收市時不成立' : '沒有觸發'}（現 ${j.now}）`) }
    for (const c of old.triggers ?? []) { const j = judge(s, c); p(`${c.side === 'bull' ? '偏多' : '偏空'}條件「${c.text}」：${j ? `${j.met ? '成立' : j.ever ? '週內成立過，收市時不成立' : '未成立'}（現 ${j.now}）` : '沒有數字可核對，要自己判斷'}`) }
  }
  return out.join('\n')
}
