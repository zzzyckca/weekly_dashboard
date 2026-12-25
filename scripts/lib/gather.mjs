// Downloads everything one run needs. A source that is down is reported in `missing` and skipped.
import fs from 'node:fs'
import path from 'node:path'
import * as X from './sources.mjs'
import * as B from './build.mjs'
import { SECTORS, addDays, addMonths, fridayOf, sessions } from './calc.mjs'
import { DATA, config, loadWatch, readJson } from './store.mjs'

const UNIVERSE = path.join(DATA, 'universe.json')
const cell = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`

/** If the GitHub data set is gone: the stock list of the last good run, priced by Yahoo. Slower, and without market values or revenue. */
const fromYahoo = async (say) => {
  if (!fs.existsSync(UNIVERSE)) return null
  const { rows } = readJson(UNIVERSE); say(`  改由 Yahoo 逐檔下載 ${rows.length} 檔，約需幾分鐘`)
  const bars = await X.yahoo(['SPY', ...rows.map((r) => r[0]), '^VIX', '^VIX3M', 'DX-Y.NYB', 'BTC-USD'], { size: 6 })
  if (!bars.has('SPY') || bars.size < rows.length * 0.9) return null
  const spx = rows.filter((r) => r[3] === 'S' || r[3] === 'B'), ndx = rows.filter((r) => r[3] === 'N' || r[3] === 'B'), member = (r, i) => `${r[0]},${i},,,,`
  return { bars, spare: true, files: { universe: ['symbol,name,sector,market_cap,avg_dollar_volume_63d', ...rows.filter((r) => r[4]).map((r) => `${r[0]},${cell(r[1])},${cell(r[2])},0,0`)].join('\n') + '\n', constituents: ['symbol,name,sector,index', ...rows.filter((r) => r[3]).map((r) => `${r[0]},${cell(r[1])},${cell(r[2])},${r[3] === 'S' ? 'SP500' : r[3] === 'N' ? 'NDX' : 'both'}`)].join('\n') + '\n', membership: ['symbol,index,date_added,date_removed,name,note', ...spx.map((r) => member(r, 'SP500')), ...ndx.map((r) => member(r, 'NDX'))].join('\n') + '\n' } }
}

/** Remember the stock list and its industries for the day a source goes missing. */
export const saveUniverse = (stock, industry) => {
  if (stock.spare) return
  const con = new Map(X.table(stock.files.constituents).map((r) => [r.symbol, r])), uni = new Map(X.table(stock.files.universe).map((r) => [r.symbol, r]))
  const rows = [...new Set([...uni.keys(), ...con.keys()])].sort().map((k) => { const c = con.get(k), u = uni.get(k); return [k, (c ?? u).name, (c ?? u).sector, c ? { SP500: 'S', NDX: 'N' }[c.index] ?? 'B' : '', u ? 1 : 0, industry.get(k) ?? ''] })
  fs.writeFileSync(UNIVERSE, `{"rows":[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`)
}

export const gather = async ({ say, rows = 1100, day, putCallFrom, known }) => {
  const cfg = config('config.json'), etfList = config('etfs.json'), names = config('industry-names.json'), watch = loadWatch().tickers, missing = [], t0 = Date.now(), lap = () => ` ${((Date.now() - t0) / 1000).toFixed(0)} 秒`
  say('1/4 美股日線（GitHub，約 108 MB）')
  const stock = (await X.stockFiles({ ...cfg.stockData, rows, say })) ?? (missing.push('GitHub 美股日線（改用 Yahoo，少了市值貢獻和營收）'), await fromYahoo(say)); if (!stock) throw new Error('美股日線取不到：GitHub 和 Yahoo 都連不上。檢查網路後再跑一次')
  say(`    ${stock.bars.size} 檔，到 ${stock.bars.get('SPY').d.at(-1)}${lap()}`)

  say('2/4 ETF、持倉、期貨（Yahoo）')
  const fed = Array.from({ length: 14 }, (_, k) => B.zq(addMonths(day.slice(0, 7), k))), need = [...etfList.map((e) => e.y ?? e.s), ...watch.map((w) => w.y ?? w.t), ...B.INDEX, ...B.EXTRA].filter((s) => !stock.bars.has(s))
  const etf = await X.yahoo([...need, ...fed]), long = await X.yahoo(B.LONG, { range: '10y', size: 4 })
  const lost = [...new Set(need)].filter((s) => !etf.has(s)); if (lost.length) missing.push(lost.length > 12 ? `Yahoo ${lost.length} 檔 ETF` : `Yahoo：${lost.join('、')}`); if (!fed.some((s) => etf.has(s))) missing.push('聯邦基金期貨')
  const gone = B.LONG.filter((s) => !long.has(s)); if (gone.length) missing.push(`Yahoo 十年日線：${gone.join('、')}`)
  say(`    ${etf.size + long.size} 檔${lap()}`)

  say('3/4 利率、信用利差、Fed 資產負債表（FRED、美國財政部）')
  const fred = await X.fred(Object.values(B.FRED), `${+day.slice(0, 4) - 10}-01-01`), year = day.slice(0, 4), nominal = await X.treasury(year), real = await X.treasury(year, true)
  const none = Object.entries(B.FRED).filter(([, id]) => !fred.has(id)).map((e) => e[1]); if (none.length) missing.push(`FRED：${none.join('、')}`); if (!nominal) missing.push('財政部殖利率（改用 FRED，會慢一天）')
  say(`    ${fred.size} 條${lap()}`)

  say('4/4 Put/Call 比率（Cboe）、行業分類、板塊 ETF 持股（State Street）')
  const have = new Set(known?.pc?.d ?? []), pc = await X.putCall(sessions(putCallFrom, day, cfg.closed).filter((d) => !have.has(d))), industry = (await X.industries()) ?? (missing.push('行業分類（沿用上次）'), new Map((fs.existsSync(UNIVERSE) ? readJson(UNIVERSE).rows : []).map((r) => [r[0], r[5]])))
  if (!pc.length && !have.has(day)) missing.push('Cboe Put/Call')
  // State Street only publishes its latest file, so weights belong to the week that just ended and never to an older one
  const days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5, fresh = days(new Date().toISOString().slice(0, 10), day) < 8, got = fresh ? await X.holdings(SECTORS.map((s) => s[2])) : null, hold = got && days(got.d, day) < 8 ? got : null
  if (fresh && !hold) missing.push('板塊 ETF 比重（State Street）')
  say(`    完成${lap()}`)
  const yields = B.mergeYields(fred, nominal, real), hy = fred.get(B.FRED.hy), ig = fred.get(B.FRED.ig)
  return { cfg, stock, industry, missing, pc, hold, src: { fred, yields }, scanSrc: { hy, ig, yields }, ctx: B.prepare({ stock, etf, long, config: cfg, names, industry, etfList, watch }) }
}

/** The market week a run is about: the last one whose final session has closed (New York time). */
export const lastWeek = (now = new Date(), closed = []) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value])), today = `${p.year}-${p.month}-${p.day}`
  for (let k = 0; k < 3; k++) {
    const f = addDays(fridayOf(today), -7 * k), last = sessions(addDays(f, -4), f, closed).at(-1)
    if (last && (last < today || (last === today && +p.hour >= 17))) return { friday: f, last }
  }
}
