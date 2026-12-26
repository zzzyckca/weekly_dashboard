// Reads a week's report the way the page will, and says in plain words what is missing or off.
import * as D from './store.mjs'
import { OPS, readings } from './cond.mjs'

const KIND = { add: '加碼', hold: '持有', trim: '減碼', watch: '觀望' }, EXPO = ['高於常態', '常態', '略低於常態', '低於常態', '防禦'], NOTES = ['breadth', 'rotation', 'leaders', 'rates', 'credit', 'risk']
const isStr = (x) => typeof x === 'string' && x.trim() !== '', len = (x) => [...String(x ?? '')].length

export const checkReport = (w) => {
  const errors = [], warnings = [], bad = (x) => errors.push(x), hint = (x) => warnings.push(x), done = () => ({ errors, warnings })
  let r; try { r = D.tryLoad(D.reportPath(w)) } catch (e) { bad(e.message); return done() }
  if (!r) { bad(`找不到 data/weeks/${w}.report.js`); return done() }
  const s = D.tryLoad(D.scanPath(w)); if (!s) bad(`找不到 ${w} 的掃描，先執行 node scripts/weekly.mjs scan`)
  const need = (o, path, keys) => { for (const k of keys) if (!isStr(o?.[k])) bad(`${path}.${k} 沒有填`) }, wordy = [], long = (x, n, name) => { if (len(x) > n) wordy.push(`${name} ${len(x)}／${n}`) }
  const list = (x, name, min, max) => { if (!Array.isArray(x)) { bad(`${name} 應該是清單`); return [] } if (x.length < min || x.length > max) hint(`${name} 有 ${x.length} 項，建議 ${min} 至 ${max} 項`); return x }
  const condition = (c, name) => { if (!OPS[c.op] || !Number.isFinite(c.v)) bad(`${name} 要寫成 {"op": "<", "v": 718}，op 只能用 ${Object.keys(OPS).join(' ')}`); else if (s && !readings(s, c.m)) bad(`${name} 的 m「${c.m}」掃描裡沒有。可用觀察名單的代號，或 ${Object.keys(s.read).join('、')}`) }

  need(r, '最外層', ['date', 'label', 'changeNote']); long(r.changeNote, 30, 'changeNote')
  need(r.verdict, 'verdict', ['headline', 'exposure', 'exposureNote']); long(r.verdict?.headline, 44, 'verdict.headline')
  if (r.verdict?.exposure && !EXPO.includes(r.verdict.exposure)) bad(`verdict.exposure 只能是：${EXPO.join('、')}`)
  list(r.verdict?.reasons, 'verdict.reasons', 3, 4).forEach((x, i) => { need(x, `verdict.reasons[${i}]`, ['bold', 'text']); long(x.text, 120, `verdict.reasons[${i}].text`) })

  const ph = list(r.macro?.phases, 'macro.phases', 3, 3), sum = ph.reduce((a, x) => a + (x.pct || 0), 0); if (ph.length && Math.abs(sum - 100) > 1) bad(`macro.phases 的機率加起來是 ${sum}，應該是 100`)
  ph.forEach((x, i) => { if (!/--accent-(success|warning|danger)/.test(x.color ?? '')) bad(`macro.phases[${i}].color 要用 var(--accent-success)、var(--accent-warning) 或 var(--accent-danger)`) })
  list(r.macro?.whatHappened, 'macro.whatHappened', 3, 5).forEach((x, i) => { need(x, `macro.whatHappened[${i}]`, ['bold', 'text']); long(x.text, 220, `macro.whatHappened[${i}].text`) })
  list(r.macro?.events, 'macro.events', 8, 10).forEach((x, i) => { need(x, `macro.events[${i}]`, ['title', 'tag', 'fact', 'why', 'impact', 'action']); if (!['good', 'bad', 'mixed', 'none'].includes(x.news)) bad(`macro.events[${i}].news 只能是 good、bad、mixed、none（none 是市場走勢本身，不算消息）`); if (x.news !== 'none') { need(x, `macro.events[${i}]`, ['react']); if (!['up', 'flat', 'down'].includes(x.moved)) bad(`macro.events[${i}].moved 只能是 up、flat、down`) } long(x.fact, 200, `macro.events[${i}].fact`); long(x.why, 120, `macro.events[${i}].why`) })

  const names = D.loadIndex()?.bubbleItems ?? [], items = list(r.bubble?.items, 'bubble.items', 11, 11); need(r.bubble, 'bubble', ['conclusion']); long(r.bubble?.conclusion, 200, 'bubble.conclusion')
  items.forEach((x, i) => { if (!(x.score >= 0 && x.score <= 5)) bad(`bubble.items[${i}].score 要在 0 至 5 之間`); if (names.length && !names.some((n) => n.replace(/\s/g, '') === String(x.metric).replace(/\s/g, ''))) bad(`bubble.items[${i}] 的名稱「${x.metric}」和之前不同，應該用：${names.join('、')}`); long(x.desc, 140, `bubble.items[${i}].desc`) })

  const sc = list(r.tradingPlan?.scenarios, 'tradingPlan.scenarios', 3, 3), ps = sc.reduce((a, x) => a + (x.prob || 0), 0); if (sc.length && Math.abs(ps - 100) > 1) bad(`三個情境的機率加起來是 ${ps}，應該是 100`)
  if (sc.filter((x) => x.active).length !== 1) bad('三個情境裡要有一個（只有一個）標 active: true')
  sc.forEach((x, i) => { need(x, `tradingPlan.scenarios[${i}]`, ['title', 'narrative', 'action']); if (!['bull', 'warn', 'bear'].includes(x.tone)) bad(`tradingPlan.scenarios[${i}].tone 只能是 bull、warn、bear`) })
  list(r.tradingPlan?.actions, 'tradingPlan.actions', 3, 6).forEach((x, i) => { need(x, `tradingPlan.actions[${i}]`, ['text', 'type']); long(x.text, 110, `tradingPlan.actions[${i}].text`) })
  const o = r.tradingPlan?.lastWeekOutcome; if (!o) hint('tradingPlan.lastWeekOutcome 沒有填，命中率會少算一週'); else if (typeof o.hit !== 'boolean') bad('tradingPlan.lastWeekOutcome.hit 要是 true 或 false')

  for (const [k, s] of [['levels', 'SPY'], ['levelsQQQ', 'QQQ']]) list(r[k], k, 5, 12).forEach((x, i) => { if (!Number.isFinite(x.p) || !isStr(x.t)) bad(`${k}[${i}] 要有 p（${s} 價位，數字）和 t（說明）`) })
  list(r.calendar, 'calendar', 3, 14).forEach((x, i) => { if (!/^\d{4}-\d\d-\d\d$/.test(x.d ?? '') || !isStr(x.what)) bad(`calendar[${i}] 要有 d（YYYY-MM-DD）和 what`); else if (x.d <= w) hint(`calendar[${i}] 的日期 ${x.d} 已經過去`) })
  list(r.triggers, 'triggers', 4, 8).forEach((x, i) => { if (!['bull', 'bear'].includes(x.side) || !isStr(x.text)) bad(`triggers[${i}] 要有 side（bull 或 bear）和 text`); if (x.m) condition(x, `triggers[${i}]`) })
  for (const k of NOTES) { if (!isStr(r.notes?.[k])) bad(`notes.${k} 沒有填`); else long(r.notes[k], 220, `notes.${k}`) }
  for (const k of ['capex', 'margin', 'ipo']) if (r.metrics?.[k] && !isStr(r.metrics.meta?.[k]?.analysis)) hint(`metrics.meta.${k}.analysis 沒有寫，那張圖下面會沒有說明`)
  if (r.metrics?.gamma) for (const k of ['callWall', 'putWall', 'gammaFlip', 'spot']) if (!Number.isFinite(r.metrics.gamma[k])) bad(`metrics.gamma.${k} 要是數字；抓不到就把整個 gamma 拿掉`)

  list(r.focus, 'focus', 3, 5).forEach((x, i) => { need(x, `focus[${i}]`, ['s', 'why', 'risk']); if (s && !s.stocks.some((q) => q.s === x.s)) bad(`focus[${i}] 的 ${x.s} 不在本週領先股名單`) })

  const H = r.portfolio?.[0]?.holdings ?? [], want = D.loadWatch().tickers.filter((x) => x.holding).map((x) => x.t), got = H.map((h) => h.ticker)
  for (const t of want) if (!got.includes(t)) bad(`持倉 ${t} 在 data/watchlist.json 裡，但文字檔沒有寫`)
  for (const t of got) if (!want.includes(t)) hint(`文字檔有 ${t}，但 data/watchlist.json 裡不是持倉`)
  for (const h of H) {
    need(h, `持倉 ${h.ticker}`, ['status', 'action', 'risk', 'invalid', 'watch']); if (!KIND[h.kind]) bad(`持倉 ${h.ticker}.kind 只能是：${Object.entries(KIND).map(([a, b]) => `${a}（${b}）`).join('、')}`)
    for (const k of ['stop', 'add']) if (h[k]) condition({ m: h.ticker, ...h[k] }, `持倉 ${h.ticker}.${k}`)
    if (!h.stop) hint(`持倉 ${h.ticker} 沒有 stop，下週無法自動核對失效線`)
    const t = s?.tick?.[h.ticker]; if (!t) continue
    const x = /單週\s*([+-]?\d+(?:\.\d+)?)%/.exec(h.status), c = /收\s*(\d+(?:\.\d+)?)/.exec(h.status)
    if (x && Math.abs(+x[1] - t.w) > 0.06) hint(`持倉 ${h.ticker} 寫單週 ${x[1]}%，掃描算出 ${t.w}%`)
    if (c && Math.abs(+c[1] / t.c - 1) > 0.002) hint(`持倉 ${h.ticker} 寫收 ${c[1]}，掃描是 ${t.c}`)
  }

  if (wordy.length) hint(`偏長的段落（字數／建議上限）：${wordy.join('、')}`)
  const all = D.weekList(), p = all[all.indexOf(w) - 1], old = p ? D.tryLoad(D.reportPath(p)) : null
  if (old) {
    const flat = (x, path = '', m = new Map()) => { if (typeof x === 'string') { if (len(x) > 24) m.set(x, path) } else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) flat(v, path ? `${path}.${k}` : k, m); return m }
    const was = flat(old), same = [...flat(r)].filter(([x, k]) => was.has(x) && !/^metrics\.|\.(metric|label|scenarioTitle)$/.test(k)).map((e) => e[1]); if (same.length) hint(`這些文字和上週一模一樣：${same.slice(0, 12).join('、')}${same.length > 12 ? ` 等 ${same.length} 處` : ''}`)
  }
  return done()
}
