#!/usr/bin/env node
// 每週掃描。用法：
//   node scripts/weekly.mjs scan                    下載數據，算到最近一個收市的交易日，寫入 data/，並印出重點
//   node scripts/weekly.mjs scan --daily            平日收市後用：股票名單、營收和財報日沿用上次的；已經是最新就不做
//   node scripts/weekly.mjs scan --week=2026-12-25  重算某一週（用週五的日期）
//   node scripts/weekly.mjs scan --dry              試一次下載和計算，不寫入任何檔案
//   node scripts/weekly.mjs brief                   再印一次重點，不下載
//   node scripts/weekly.mjs tv                      印出 TradingView 觀察清單的代號：領先股裡可以等買點的
//   node scripts/weekly.mjs new                     開一份空白的文字檔，會沿用的欄位先填好
//   node scripts/weekly.mjs english                 開英文檔，每一段先放中文，等著改寫
//   node scripts/weekly.mjs check                   檢查最新一週的文字檔（中文和英文），並更新 data/index.js
// 只用 Node 18 以上內建的功能，不用安裝任何套件。
import * as B from './lib/build.mjs'
import * as D from './lib/store.mjs'
import { addDays, fridayOf, sessions } from './lib/calc.mjs'
import { gather, latest } from './lib/gather.mjs'
import { hourly, patience, refused } from './lib/sources.mjs'
import { brief, waiting } from './lib/brief.mjs'
import { checkReport } from './lib/check.mjs'
import { draft } from './lib/draft.mjs'
import { englishHints, startEnglish } from './lib/english.mjs'

const [cmd, ...rest] = process.argv.slice(2), opt = Object.fromEntries(rest.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.join('=') || '1'] }))
const say = (s) => console.log(s)
const stop = (s) => { console.error(`\n停止：${s}`); process.exit(1) }

/** The last week that is over, which is the one to write about, and the last one with numbers. */
const over = () => D.weekList().filter((w) => { const s = D.tryLoad(D.scanPath(w)); return s && !s.part }).at(-1), scanned = () => D.weekList().filter((w) => D.tryLoad(D.scanPath(w))).at(-1)

const scan = async () => {
  const closed = D.config('config.json').closed, now = latest(new Date(), closed, opt.from), asked = opt.week && fridayOf(opt.week), { friday: week, last, part } = !asked || asked === now.friday ? now : { friday: asked, last: sessions(addDays(asked, -4), asked, closed).at(-1) }
  if (asked > now.friday) stop(`${asked} 這一週還沒開始`)
  const known = D.loadSeries(), had = D.tryLoad(D.scanPath(week)); if (opt.daily && !opt.dry && !opt.force && had?.asof === last && !had.missing?.length) return say(`數字已經到 ${last}，不用再做`)
  if (opt.daily) patience.busy = 12
  say(part ? `掃描 ${week} 這一週，到 ${last} 收市為止` : `掃描 ${week} 這一週（最後交易日 ${last}）`)
  const g = await gather({ say, week, day: last, putCallFrom: addDays(last, known ? -30 : -380), known, quick: opt.daily, also: (D.loadRecord()?.rows ?? []).filter((r) => !r[5]).map((r) => r[1]) }), { ctx } = g, have = ctx.ix.at(-1)
  if (have < last) stop(`美股日線只到 ${have}，還沒有 ${last}。收市後一小時左右再跑`)
  const t = ctx.ix.indexOf(last); if (t < 0) stop(`美股日線缺 ${last} 這一天。如果當天臨時休市，把日期加進 scripts/config.json 的 closed`)
  const gaps = sessions(ctx.ix[t - 60], last, closed).filter((d) => !ctx.ix.includes(d)); if (gaps.length) stop(`美股日線缺 ${gaps.join('、')}。資料源通常一兩天內會補上；若是臨時休市，把日期加進 scripts/config.json 的 closed`)
  const thin = Math.min(...ctx.mk.D.count.slice(t - 60, t + 1)); if (thin < 485) stop(`標普 500 成分股只有 ${thin} 檔有價，數據不完整，晚一點再跑`)

  const s = B.scanWeek(ctx, week, { ...g.scanSrc, late: [] }); s.missing = g.missing; if (part) s.part = 1; if (opt.daily) s.quick = 1; s.built = new Date().toISOString()
  // which stocks lead is only known now, so what they traded inside each day comes last
  const ask = [...new Set([...B.charted(ctx, s)].filter(([k]) => !g.charts[k]).map((e) => e[1]))], t0 = Date.now(); say('6/6 領先股、觀察名單的小時線（Yahoo）')
  const hours = await hourly(ask, ctx.ix[Math.max(0, t + 1 - Volume.CANDLES)], last), none = ask.filter((q) => !hours.has(q)); if (none.length) g.missing.push(`Yahoo 小時線：${none.length > 12 ? `${none.length} 檔` : none.join('、')}（成交量分布改用日線估算）`)
  say(`    ${hours.size} 檔 ${((Date.now() - t0) / 1000).toFixed(0)} 秒`)
  const lost = g.missing.length ? `取不到：${g.missing.join('；')}${refused.size ? `。網站回應：${[...refused].map(([h, n]) => `${h} ${n || '沒有回應'}`).join('、')}` : ''}` : '所有來源都取到。'
  if (opt.dry) return say(`\n試跑完成，沒有寫入任何檔案。標普 500 有 ${s.n} 檔，全部美股名單 ${s.wide} 檔，領先股 ${s.stocks.length} 檔，SPY ${s.tick.SPY.c}。\n${lost}`)
  if (had && !opt.force && had.asof === s.asof && !(had.quick && !opt.daily) && (had.missing?.length ?? 0) < s.missing.length + (opt.daily ? 1 : 0)) { const why = `這次有來源取不到（${s.missing.join('；')}），而 ${last} 之前已有較完整的掃描，所以保留舊檔。要覆寫就加 --force`; if (opt.daily) return say(why); stop(why) }
  const st = B.stockWeek(ctx, week, s, g.hold); s.earn = B.reports(g.earn, [...st.rows.map((r) => r[0]), ...ctx.mk.liquid, ...Object.keys(s.tick)]) ?? D.earnBefore(week) ?? undefined
  D.saveScan(week, s); D.saveDays(g.charts); D.saveCharts(week, B.chartWeek(ctx, week, s, hours, D.loadDays())); D.saveStocks(week, st); D.saveNames(ctx.info)
  if (!known || week >= known.w.at(-1)) { // an older week needs nothing newer than what is there
    const rec = B.record(ctx, D.loadRecord(), t); D.saveRecord(rec); D.savePrices(B.priceBook(ctx, t, new Set([...st.rows.map((r) => r[0]), ...s.etfs.map((e) => e.s), ...Object.keys(s.tick), ...rec.rows.map((r) => r[1])])))
  }
  // long-run series: prices, rates and ratios over ten years again; the market's own numbers only for the last few weeks, and the older ones stay as they were written
  const old = known && known.w.at(-1) > week ? null : known, from = known ? addDays(known.w.at(-1), -28) : '', all = ctx.decade.filter((f) => f <= week && f >= (known?.w[0] ?? '')), inner = new Set(ctx.ends.filter(([f], i) => i >= 52 && f >= from && f <= week).map((e) => e[0]))
  if (!known || old) {
    const m = D.mergeWeekly(known, all, B.weeklySeries(ctx, all, g.src, inner)), fed = B.fedOdds(ctx, week, last, g.cfg.fomc, g.src), i0 = Math.max(260, known ? Math.min(t - 25, ctx.ix.indexOf(known.d.d.at(-1)) - 5) : t - 755)
    const pc = [...(known?.pc?.d ?? []).map((d, i) => [d, known.pc.t[i], known.pc.e[i]]), ...g.pc].sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-520), cp = g.src.fred.get(B.FRED.cp)
    D.saveSeries({ ...m, d: D.mergeDaily(known?.d, B.dailySeries(ctx, i0, t)), pc: { d: pc.map((x) => x[0]), t: pc.map((x) => x[1]), e: pc.map((x) => x[2]) }, cp: cp ? { m: cp.map((x) => x[0].slice(0, 7)), v: cp.map((x) => x[1]) } : known?.cp, fed: [...(known?.fed ?? []).filter((x) => x.w !== week), ...(fed ? [fed] : [])].sort((a, b) => (a.w < b.w ? -1 : 1)).slice(-60) })
  }
  D.saveLists(g.lists); D.buildIndex()
  const fomc = g.cfg.fomc.at(-1); if (Date.parse(fomc) - Date.parse(last) < 200 * 864e5) say(`\n提醒：scripts/config.json 的 fomc 只到 ${fomc}，到 federalreserve.gov 查下一年的會議日期補上`)
  say('\n' + brief(week)); if (g.missing.length) say(`\n注意，這次${lost}`)
  say(`\n已寫入 data/weeks/${week}.scan.js。打開 index.html 就看得到數字；${part ? `這一週還沒完，頁面用今天的數字和上一份週報的計劃` : `文字分析寫在 data/weeks/${week}.report.js`}`)
}

try {
  if (cmd === 'scan') await scan()
  else if (cmd === 'brief') say(brief(opt.week ? fridayOf(opt.week) : scanned()))
  else if (cmd === 'tv') {
    const w = opt.week ? fridayOf(opt.week) : scanned(), s = D.tryLoad(D.scanPath(w)), l = waiting(s), all = l.flatMap((q) => q.l), odd = all.filter((k) => !k.includes(':'))
    say(`${s.asof} 收市：${l.map((q) => `${q.name} ${q.l.length} 檔`).join('、')}，共 ${all.length} 檔`); if (odd.length) say(`不知道在哪個交易所，已略過：${odd.join('、')}`)
    say(JSON.stringify(l.flatMap((q) => [`###${q.name}`, ...q.l.filter((k) => k.includes(':'))])))
  }
  else if (cmd === 'new') { const w = opt.week ? fridayOf(opt.week) : over(); draft(w, opt.force); say(`已開好 data/weeks/${w}.report.js，填好後執行 node scripts/weekly.mjs check`) }
  else if (cmd === 'english') { const w = opt.week ? fridayOf(opt.week) : over(), n = startEnglish(w); say(n ? `已開好 data/weeks/${w}.report.en.js，有 ${n} 段還是中文。逐段改寫成英文，再執行 node scripts/weekly.mjs check` : `data/weeks/${w}.report.en.js 每一段都有英文`) }
  else if (cmd === 'check') {
    const w = opt.week ? fridayOf(opt.week) : over(), { errors, warnings } = checkReport(w)
    if (!errors.length) try { warnings.push(...englishHints(w)) } catch (e) { errors.push(e.message) }
    for (const x of warnings) say(`提醒：${x}`); for (const x of errors) say(`要改：${x}`)
    if (errors.length) stop(`${w} 的文字檔有 ${errors.length} 處要改，改好再跑一次`)
    D.buildIndex(); say(`${w} 沒問題，data/index.js 已更新${warnings.length ? `（${warnings.length} 個提醒可看可不看）` : ''}`)
  } else say('用法：\n  node scripts/weekly.mjs scan    下載數據並算出這一週（加 --dry 只試跑，不寫入；平日加 --daily）\n  node scripts/weekly.mjs brief   再印一次重點\n  node scripts/weekly.mjs tv      印出 TradingView 觀察清單的代號\n  node scripts/weekly.mjs new     開一份空白的文字檔\n  node scripts/weekly.mjs english 開英文檔\n  node scripts/weekly.mjs check   檢查文字檔並更新目錄')
} catch (e) { stop(e.message) }
