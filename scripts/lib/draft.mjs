// An empty report for the week, with everything that carries over already filled in.
import fs from 'node:fs'
import * as D from './store.mjs'

export const draft = (w, force) => {
  if (fs.existsSync(D.reportPath(w)) && !force) throw new Error(`data/weeks/${w}.report.js 已經存在。要重頭來過就加 --force`)
  const s = D.tryLoad(D.scanPath(w)); if (!s) throw new Error(`還沒有 ${w} 的掃描，先執行 node scripts/weekly.mjs scan`)
  const list = D.weekList().filter((x) => x < w), last = list.reverse().map((x) => D.tryLoad(D.reportPath(x))).find((r) => r?.tradingPlan) ?? {}, was = last.tradingPlan?.scenarios?.find((x) => x.active), own = new Map((last.portfolio?.[0]?.holdings ?? []).map((h) => [h.ticker, h]))
  const averages = (t) => [['ma100', '100 日線'], ['ma50', '50 日線'], ['ma200', '200 日線'], ['ma20', '20 日線']].map(([k, n]) => ({ p: Math.round(t[k] * 10) / 10, t: n })).sort((a, b) => b.p - a.p)
  const m = last.metrics ?? {}, carry = (k) => (m[k] ? { [k]: m[k] } : {}), meta = Object.fromEntries(['capex', 'margin', 'ipo'].filter((k) => m[k]).map((k) => [k, { status: m.meta?.[k]?.status ?? 'neutral', highlightNum: m.meta?.[k]?.highlightNum ?? '', highlightLabel: m.meta?.[k]?.highlightLabel ?? '', analysis: '' }]))
  const fomc = D.config('config.json').fomc.find((d) => d > w)
  D.saveReport(w, {
    date: w, label: w.replaceAll('-', '/'), changeNote: '',
    verdict: { headline: '', exposure: last.verdict?.exposure ?? '', exposureNote: '', reasons: [1, 2, 3].map(() => ({ bold: '', text: '' })) },
    notes: { breadth: '', rotation: '', leaders: '', rates: '', credit: '', risk: '' },
    levels: averages(s.tick.SPY), levelsQQQ: averages(s.tick.QQQ),
    calendar: fomc ? [{ d: fomc, what: 'FOMC 利率決定', why: '', hot: true }] : [],
    triggers: [], focus: [],
    macro: { phases: (last.macro?.phases ?? []).map((p) => ({ label: p.label, pct: p.pct, color: p.color })), whatHappened: [], events: [] },
    bubble: { conclusion: '', items: (last.bubble?.items ?? []).map((x) => ({ metric: x.metric, score: x.score, fullMark: 5, desc: '' })) },
    metrics: { ...carry('capex'), ...carry('margin'), ...carry('ipo'), meta },
    tradingPlan: { scenarios: ['bull', 'warn', 'bear'].map((tone) => ({ title: '', prob: 0, tone, narrative: '', action: '' })), actions: [], lastWeekOutcome: { scenarioTitle: was?.title ?? '', hit: null, note: '' } },
    portfolio: [{ profileId: 'p_default', name: '預設組合', holdings: D.loadWatch().tickers.filter((x) => x.holding).map((x) => ({ ticker: x.t, kind: own.get(x.t)?.kind ?? '', status: '', action: '', trigger: '', risk: '', invalid: '', watch: '', ...(own.get(x.t)?.stop ? { stop: own.get(x.t).stop } : {}), ...(own.get(x.t)?.add ? { add: own.get(x.t).add } : {}) })) }],
  })
}
