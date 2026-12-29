// Downloads everything one run needs. A source that is down is reported in `missing` and skipped.
import * as X from './sources.mjs'
import * as B from './build.mjs'
import { SECTORS, addDays, addMonths, fridayOf, sessions } from './calc.mjs'
import { config, earnBefore, holdBefore, loadLists, loadRevenue, loadWatch, revenueBefore } from './store.mjs'

// The wide list: worth 2 billion dollars or more, and 20 million or more traded on an average day of the last 63
const WORTH = 2e9, TRADED = 2e7, DAYS = 63
const traded = (b) => { let s = 0, n = 0; for (let i = (b?.d.length ?? 0) - 1; i >= 0 && n < DAYS; i--) if (b.v[i] === b.v[i]) { s += b.c[i] * b.v[i]; n++ } return n < DAYS ? 0 : s / DAYS }

/** Index members over time, [[symbol, index, from, to, sector], ...]. The sources only know today's list, so who came and who left is worked out here, week by week. */
export const follow = (rows, index, now, from) => {
  const open = rows.filter((r) => r[1] === index && !r[3]), had = new Set(open.map((r) => r[0])), came = [...now.keys()].filter((k) => !had.has(k)), left = open.filter((r) => !now.has(r[0]))
  if (came.length > 30 || left.length > 30) return null // no index changes this much in a few weeks: the list is broken
  for (const r of left) r[3] = from
  for (const r of open) if (now.get(r[0])) r[4] = now.get(r[0])
  for (const k of came) rows.push([k, index, from, '', now.get(k)])
  return { came, left: left.map((r) => r[0]) }
}

/** quick: the run of a weekday evening. The lists, revenue and reporting dates are the ones of the last full run, because Nasdaq does not answer GitHub's machines and none of them changes much within a week. */
export const gather = async ({ say, week, day, putCallFrom, known, quick, also = [] }) => { // also: stocks to ask Yahoo about even if they have dropped off the list
  const cfg = config('config.json'), etfList = config('etfs.json'), names = config('industry-names.json'), watch = loadWatch().tickers, saved = loadLists(), missing = [], t0 = Date.now(), lap = () => ` ${((Date.now() - t0) / 1000).toFixed(0)} 秒`
  // Nasdaq, State Street and the SEC only say how things stand today: right for the week that just ended, not for an older one
  const days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5, fresh = days(new Date().toISOString().slice(0, 10), day) < 8

  say(`1/6 股票名單（${quick ? '用上次的' : 'Nasdaq'}）、標普 500 成分股（State Street）`)
  const all = quick ? null : await X.listed(), ndx = fresh && !quick ? await X.nasdaq100() : null, got = fresh ? await X.holdings(SECTORS.map((s) => s[2])) : null, held = got && days(got.d, day) < 8 ? got : null, hold = held ?? (fresh ? holdBefore(week, day) : null), members = saved.members.map((r) => [...r]), monday = addDays(week, -4)
  if (!all && !quick) missing.push('Nasdaq 股票名單（沿用上次）')
  const change = (index, now, title, source) => {
    const c = now && follow(members, index, now, monday); if (!c) { missing.push(source); return }
    if (c.came.length + c.left.length) say(`    ${title}：${[c.came.length && `加入 ${c.came.join('、')}`, c.left.length && `移出 ${c.left.join('、')}`].filter(Boolean).join('；')}`)
  }
  if (fresh) { change('SP500', held && new Map(Object.entries(held.w).flatMap(([etf, l]) => l.map(([k]) => [k, SECTORS.find((s) => s[2] === etf)[0]]))), '標普 500 成分股', `板塊 ETF 比重（State Street${hold ? '，沿用上次' : ''}）`); if (!quick) change('NDX', ndx && new Map(ndx.map((k) => [k, ''])), '那斯達克 100 成分股', '那斯達克 100 成分股（沿用上次）') }
  const inside = new Set(members.filter((r) => !r[3] || r[3] > addDays(day, -400)).map((r) => r[0])), asked = (all ?? saved.stocks).filter((r) => (r.stock && r.cap >= WORTH) || inside.has(r.s))
  say(`    ${asked.length} 檔${lap()}`)

  say('2/6 股票日線（Yahoo）')
  const lost = [], bars = await X.yahoo(['SPY', ...asked.map((r) => r.s), ...inside, ...also], { lost })
  if (!bars.has('SPY') || lost.length > asked.length * 0.03) throw new Error(`Yahoo 有 ${lost.length} 檔股票沒有回應。檢查網路，過一會再跑一次`)
  if (lost.length) missing.push(`Yahoo 股票日線：${lost.length > 12 ? `${lost.length} 檔` : lost.join('、')}`)
  for (const r of asked) r.liquid = r.stock && r.cap >= WORTH && traded(bars.get(r.s)) >= TRADED
  const list = asked.filter((r) => r.liquid || inside.has(r.s)), keep = new Set(['SPY', ...inside, ...also, ...list.map((r) => r.s)]); for (const k of bars.keys()) if (!keep.has(k)) bars.delete(k)
  say(`    ${bars.size} 檔，到 ${bars.get('SPY').d.at(-1)}${lap()}`)

  say('3/6 ETF、觀察名單、期貨（Yahoo）')
  const fed = Array.from({ length: 14 }, (_, k) => B.zq(addMonths(day.slice(0, 7), k))), need = [...etfList.map((e) => e.y ?? e.s), ...watch.map((w) => w.y ?? w.t), ...B.INDEX, ...B.EXTRA].filter((s) => !bars.has(s))
  const etf = await X.yahoo([...need, ...fed]), long = await X.yahoo(B.LONG, { range: '10y', size: 4 }); for (const m of [bars, etf, long]) B.addPayouts(m, config('payouts.json'))
  const none = [...new Set(need)].filter((s) => !etf.has(s)); if (none.length) missing.push(none.length > 12 ? `Yahoo ${none.length} 檔 ETF` : `Yahoo：${none.join('、')}`); if (!fed.some((s) => etf.has(s))) missing.push('聯邦基金期貨')
  const gone = B.LONG.filter((s) => !long.has(s)); if (gone.length) missing.push(`Yahoo 十年日線：${gone.join('、')}`)
  // the daily charts: five years of days, and what was traded inside each day, from five-minute bars where Yahoo still has them and hourly ones before
  const charts = {}, five = await X.yahoo(B.CHARTS, { range: '5y', size: 2 }); for (const s of B.CHARTS) {
    const [hours, fives] = await Promise.all([X.intraday(s, '60m', '730d'), X.intraday(s, '5m', '60d')]), px = five.get(s) ?? bars.get(s) ?? etf.get(s); if (px) charts[s] = B.dayRows(px, { hours, fives }, day)
    if (!five.has(s)) missing.push(`${s} 五年日線（這次只更新近兩年）`); if (!hours) missing.push(`${s} 小時線（成交量分布改用日線估算）`); if (!fives && fresh) missing.push(`${s} 五分鐘線（這次沒有四週和一週的成交量分布）`)
  }
  say(`    ${etf.size + long.size} 檔${lap()}`)

  say('4/6 利率、信用利差、Fed 資產負債表（FRED、美國財政部）')
  const year = day.slice(0, 4), fred = await X.fred(Object.values(B.FRED), `${+year - 10}-01-01`), nominal = await X.treasury(year), real = await X.treasury(year, true)
  const no = Object.entries(B.FRED).filter(([, id]) => !fred.has(id)).map((e) => e[1]); if (no.length) missing.push(`FRED：${no.join('、')}`); if (!nominal) missing.push('財政部殖利率（改用 FRED，會慢一天）')
  say(`    ${fred.size} 條${lap()}`)

  say(quick ? '5/6 Put/Call 比率（Cboe）；營收和財報日用上次的' : '5/6 Put/Call 比率（Cboe）、營收（SEC）、財報日（Nasdaq）')
  const have = new Set(known?.pc?.d ?? []), pc = await X.putCall(sessions(putCallFrom, day, cfg.closed).filter((d) => !have.has(d)))
  const due = quick ? sessions(addDays(day, -12), day, cfg.closed).at(-2) : day; if (![...have, ...pc.map((p) => p[0])].some((d) => d >= due)) missing.push('Cboe Put/Call') // on a weekday evening Cboe has not published that day yet
  const filed = fresh && !quick ? await X.revenue(day) : null, revenue = filed ?? (quick && loadRevenue()) ?? revenueBefore(week); if (fresh && !filed && !quick) { missing.push('營收（SEC，沿用上次）'); if (!X.contact()) say('    SEC 要求留一個聯絡電郵，還沒設定。做法寫在 README 的「營收要設定一個電郵」') }
  const earn = quick ? null : await X.earnings(Array.from({ length: 70 }, (_, k) => addDays(week, k + 1)).filter((d) => new Date(d + 'T00:00:00Z').getUTCDay() % 6)); if (!earn && !quick) missing.push(`Nasdaq 財報日${earnBefore(week) ? '（沿用上次）' : ''}`)
  say(`    完成${lap()}`)

  const yields = B.mergeYields(fred, nominal, real), hy = fred.get(B.FRED.hy), ig = fred.get(B.FRED.ig)
  return { cfg, missing, pc, hold, earn, lists: { stocks: all ? list : saved.stocks, members, revenue: filed && list.filter((r) => filed.has(r.s)).map((r) => [r.s, filed.get(r.s).yoy, filed.get(r.s).q]) }, src: { fred, yields }, scanSrc: { hy, ig, yields }, ctx: B.prepare({ bars, list, members, revenue, etf, long, config: cfg, names, etfList, watch }), charts }
}

/** What a run is about, by New York time: the last session that has closed, its week, and whether that week still has sessions to come. A day counts from the time `from`. */
export const latest = (now = new Date(), closed = [], from = '17:00') => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value])), today = `${p.year}-${p.month}-${p.day}`
  const last = sessions(addDays(today, -12), today, closed).filter((d) => d < today || `${p.hour}:${p.minute}` >= from).at(-1), friday = fridayOf(last)
  return { friday, last, part: sessions(last, friday, closed).length > 1 }
}
