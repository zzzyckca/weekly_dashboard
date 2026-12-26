// The English side of a week's report: which texts need it, and whether the English still says the same numbers.
import fs from 'node:fs'
import path from 'node:path'
import * as D from './store.mjs'

const HAN = /[\u3000-\u303f\uff00-\uffef\u3400-\u9fff]/
// Fields that the page looks up in assets/en.js, or never shows
const SKIP = /\.metric$|^verdict\.(exposure|from)$|^(date|label)$|^portfolio\.\d+\.name$|^metrics\.(meta\.(rrg|rates|breadth|sectors|vix|indices)|sectors|rrg|gamma\.putWallLabel)\b/
/** Every text of a report that the English page shows: [['verdict.headline', '大盤站回…'], ...] */
export const texts = (report) => {
  const out = [], walk = (o, p) => { for (const [k, v] of Object.entries(o ?? {})) { const q = p ? `${p}.${k}` : k; if (SKIP.test(q)) continue; if (typeof v === 'string') { if (HAN.test(v)) out.push([q, v]) } else if (v && typeof v === 'object') walk(v, q) } }
  walk(report, ''); return out
}

// ---- numbers, written out in full so that 92.8億 and $9.28 billion compare as the same amount
const N = '\\d+(?:\\.\\d+)?', ZH = { 億: 1e8, 萬: 1e4, 兆: 1e12, 千萬: 1e7, K: 1e3, M: 1e6, B: 1e9 }, EN = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 }, MONTH = 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec', key = (x) => String(+(+x).toPrecision(6)), year = (x) => /^20[0-4]\d$/.test(x)
const AVERAGE = { 20: '月線', 60: '季線' } // the English gives the number of days
const DIGIT = { 一: 1, 兩: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }, WORDS = [['one', 'first', 'once'], ['two', 'second', 'twice', 'half'], ['three', 'third'], ['four', 'fourth'], ['five', 'fifth'], ['six', 'sixth'], ['seven', 'seventh'], ['eight', 'eighth'], ['nine', 'ninth'], ['ten', 'tenth'], ['eleven', 'eleventh'], ['twelve', 'twelfth']]
const plain = (s) => s.replace(/(?<![\d.])\d{1,3}(?:,\d{3})+(?!\d)/g, (n) => n.replace(/,/g, '')).replace(/\b[FC]Y ?\d{2,4}|\b(?:\d{2,4})?F?Q[1-4]E?(?![\d.])/g, ' ').replace(/\d{4}\/\d{1,2}\/(\d{1,2})/g, ' $1 ') // quarters, fiscal years and full dates
const amounts = (s, units, out) => { const u = Object.keys(units).map((k) => (/[A-Z]/.test(k) ? `${k}(?![A-Za-z])` : k)).join('|'), R = new RegExp(`(${N})(?:\\s*(?:-|–|至|to)\\s*[$+]*(${N}))?\\s*(${u})`, 'g'); return s.replace(R, (_, a, b, w) => { if (b) out.add(key(units === EN && a >= 1000 ? a : a * units[w])); // "214,000 to 7.739 million" does not share its unit
    out.add(key((b ?? a) * units[w])); return ' ' }) }
export const numbersZh = (s) => {
  const out = new Set(); let t = plain(s).replace(/([1-9])\s*成(?![長交為分本份績就員功立型])/g, ' $10 ').replace(/([一二兩三四五六七八九])成(半|[一二三四五六七八九])?/g, (_, a, b) => ` ${DIGIT[a] * 10 + (b === '半' ? 5 : DIGIT[b] ?? 0)} `).replace(/(?<![\d.])(?:1[0-2]|[1-9])\/(?:3[01]|[12]\d|0?[1-9])(?![\d.])(?:-(?:(?:1[0-2]|[1-9])\/)?(\d{1,2})(?![\d.%]))?/g, (m, b) => ` ${m.split(/[/-]/)[1]} ${b ?? ''} `)
  t = amounts(t, ZH, out).replace(/([一兩二三四]|\d)\s*碼/g, (_, n) => ` ${25 * (DIGIT[n] ?? n)} `).replace(/(?<![近去\d])\d+(?:\s*、\s*\d+)*\s*月(?!度)/g, ' ')
  for (const m of t.match(new RegExp(N, 'g')) ?? []) if (!year(m)) out.add(key(m)); return out
}
export const numbersEn = (s) => {
  const out = new Set(), t = amounts(plain(s).replace(new RegExp(`\\b(${MONTH})[a-z]*(?= \\d)`, 'g'), ' '), EN, out)
  for (const m of t.match(new RegExp(N, 'g')) ?? []) if (!year(m)) out.add(key(m)); return out
}

/** What only one side says. A number written as a word in English counts as said. */
export const numbersApart = (zh, en) => {
  const a = numbersZh(zh), b = numbersEn(en), said = new Set(WORDS.flatMap((l, i) => (new RegExp(`\\b(?:${l.join('|')})\\b`, 'i').test(en) ? [String(i + 1)] : [])))
  return { lost: [...a].filter((x) => !b.has(x) && !said.has(x)), more: [...b].filter((x) => !a.has(x) && !(AVERAGE[x] && zh.includes(AVERAGE[x]))) }
}

export const englishPath = (w) => path.join(D.WEEKS, `${w}.report.en.js`)
/** What is off in a week's English file: {missing: [path], han: [path], extra: [path], numbers: ['path：…']} */
export const compare = (report, en) => {
  const t = texts(report), at = new Map(t), r = { missing: [], han: [], extra: Object.keys(en).filter((p) => !at.has(p)), numbers: [] }
  for (const [p, zh] of t) {
    const e = en[p]; if (typeof e !== 'string' || !e.trim()) { r.missing.push(p); continue }
    if (HAN.test(e)) { r.han.push(p); continue }
    const { lost, more } = numbersApart(zh, e); if (lost.length || more.length) r.numbers.push(`${p}：${[lost.length && `中文有 ${lost.join('、')}`, more.length && `英文多了 ${more.join('、')}`].filter(Boolean).join('，')}`)
  }
  return r
}
/** Starts a week's English file: every text that still needs English, in Chinese, ready to be written over. English that is already there stays. */
export const startEnglish = (w) => {
  const report = D.tryLoad(D.reportPath(w)); if (!report) throw new Error(`找不到 data/weeks/${w}.report.js`)
  const old = D.tryLoad(englishPath(w)) ?? {}, t = texts(report), out = Object.fromEntries(t.map(([p, zh]) => [p, old[p] && !HAN.test(old[p]) ? old[p] : zh])); D.saveEnglish(w, out)
  return Object.values(out).filter((s) => HAN.test(s)).length
}
/** Reminders about a week's English, for the check command. */
export const englishHints = (w) => {
  const en = D.tryLoad(englishPath(w)); if (!en) return ['還沒有英文版。執行 node scripts/weekly.mjs english 開檔']
  const c = compare(D.tryLoad(D.reportPath(w)), en), names = namesWithoutEnglish(w), few = (l) => l.slice(0, 8).join('、') + (l.length > 8 ? ` 等 ${l.length} 處` : '')
  return [c.missing.length && `英文版缺了：${few(c.missing)}`, c.han.length && `英文版還有中文：${few(c.han)}`, c.extra.length && `英文版多了，中文已經沒有這一段：${few(c.extra)}`, c.numbers.length && `中英文的數字不同，逐一看：\n    ${c.numbers.join('\n    ')}`, names.length && `assets/en.js 沒有這些名稱的英文：${names.join('、')}`].filter(Boolean)
}
/** Names in the week's data that assets/en.js has no English for. */
export const namesWithoutEnglish = (w) => {
  const src = fs.readFileSync(path.join(D.ROOT, 'assets', 'en.js'), 'utf8'), s = D.tryLoad(D.scanPath(w)), known = D.loadIndex()?.en ?? {}, need = new Set([...(s?.etfs ?? []).map((e) => e.n), ...(s?.sectors ?? []).map((e) => e.g), ...(s?.industries ?? []).map((e) => e.g), ...(s?.themes ?? []).map((e) => e.g), ...D.loadWatch().tickers.map((e) => e.n)])
  return [...need].filter((n) => HAN.test(n) && !known[n] && !src.includes(`${JSON.stringify(n)}: `))
}
