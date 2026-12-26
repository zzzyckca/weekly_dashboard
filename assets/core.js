// Shared by every page: the data files call WEEKLY.*, everything else hangs off App.
window.WEEKLY = {
  weeks: {}, // week -> {scan, report, english, stocks, charts}
  shelves: {}, // the files of data/prices/ that are in
  index(d) { this.toc = d }, series(d) { this.long = d },
  scan(w, d) { (this.weeks[w] ??= {}).scan = d }, report(w, d) { (this.weeks[w] ??= {}).report = d },
  stocks(w, d) { (this.weeks[w] ??= {}).stocks = d }, charts(w, d) { (this.weeks[w] ??= {}).charts = d }, names(d) { this.company = d },
  english(w, d) { (this.weeks[w] ??= {}).english = d }, words(d) { this.en = d }, days(d) { this.daily = d }, record(d) { this.trades = d }, prices(i, d) { this.shelves[i] = d },
}
window.App = (() => {
  const A = { tabs: {}, live: {}, inner: {}, order: {}, views: {}, lang: 'zh' } // views: place on the page -> the stretch its charts show

  // ---- language: the pages are written in Chinese. assets/en.js has the English for every text, keyed by the Chinese.
  const en = () => A.lang === 'en'
  /** A text of the page. {0}, {1} in it stand for the values that follow. */
  const $t = A.$t = (k, ...a) => { let s = en() ? WEEKLY.en?.page[k] ?? k : k; if (a.length) s = s.replace(/\{(\d)\}/g, (_, i) => a[i]); return a.length && en() ? s.replace(/(?<![\d.,/])1 (week|stock|leader|other|day|symbol|call|point)s\b/g, '1 $1') : s }
  /** A name that comes from the data: a sector, an industry, an ETF. */
  const $n = A.$n = (zh) => (en() ? WEEKLY.en?.names[zh] ?? WEEKLY.toc?.en?.[zh] ?? zh : zh)
  /** A report with its texts in English, where they have been written. words: {'verdict.headline': '...'} */
  A.inEnglish = (r, words) => { const out = structuredClone(r); for (const [p, t] of Object.entries(words)) { const k = p.split('.'), last = k.pop(), o = k.reduce((q, i) => q?.[i], out); if (o && last in o) o[last] = t } return out }

  // ---- text and numbers
  A.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  // The reports are often typed with half-width punctuation and no gap between Chinese and numbers, which reads as one
  // solid block. This only changes how they are shown: same words, same numbers.
  const HAN = '\u3400-\u9fff', CJK = `${HAN}，。；：、（）「」『』！？`, han = new RegExp(`[${HAN}]`), cjk = new RegExp(`[${CJK}]`), re = (r) => new RegExp(r, 'g')
  const COLON = re(`(?<=[${CJK})%]) ?: ?|: ?(?=[${CJK}(])|(?<=[A-Za-z]): ?(?=[A-Za-z0-9])|: ?$`), GAP1 = re(`([${HAN}])(?=[A-Za-z0-9+−$<>=~#&])`), GAP2 = re(`([A-Za-z0-9%+])(?=[${HAN}])`), TIGHT = /\s+(?=[，。；：、（）」』！？])|(?<=[，。；：、（）「『！？])\s+/g
  A.tidy = (s) => {
    let t = String(s ?? ''); if (!han.test(t)) return en() ? t.replace(/(?<![\w.%)/-])-(?=\d)/g, '−').replace(/(\d%?)-(?=[a-z\d])/g, '$1-\u2060') : t // English: a true minus, and 200-day stays on one line
    t = t.replace(/(?<![\d.])\d{1,3}(?:,\d{3})+(?!\d)/g, (n) => n.replace(/,/g, '\u0001')).replace(/,(?!\s)/g, '，').replace(/; ?/g, '；').replace(COLON, '：')
    for (let i = 0; i < 2; i++) t = t.replace(/\(([^()]*)\)/g, (m, x, at, all) => (han.test(x) || cjk.test(all.slice(0, at).trimEnd().at(-1) ?? '') || cjk.test(all[at + m.length] ?? '') ? `（${x}）` : m))
    t = t.replace(/([A-Za-z0-9%])\((?=[^()]*\))/g, '$1 (').replace(/\)(?=[A-Za-z0-9])/g, ') ')
    t = t.replace(/(?<![\w.%)）/-])-(?=\d)(?!\d+ ?[年月日週季])/g, '−')
    t = t.replace(/(\d%?)-(?=\d)/g, '$1-\u2060') // keeps a range such as 12/28-12/29 on one line
    return t.replace(GAP1, '$1 ').replace(GAP2, '$1 ').replace(TIGHT, '').replace(/\u0001/g, ',')
  }
  A.txt = (s) => A.esc(A.tidy(s))
  /** A long text as sentences, one per line. Never cut inside brackets or quotes; a very short one stays with the one before. */
  A.lines = (s) => {
    if (en() && !han.test(s)) return String(s ?? '').split(/(?<=(?:[^\s.]{2}|\d)[.!?]["”)]?)(?<!\b(?:vs|No|St|Inc|Corp|Co|Ltd|Mr|Ms|Dr)\.)\s+(?=["“(]?[A-Z0-9$])/)
    const out = []; let cur = '', deep = 0
    for (const c of A.tidy(s)) { cur += c; if ('（「『('.includes(c)) deep++; else if ('）」』)'.includes(c)) deep = Math.max(0, deep - 1); else if (!deep && '。；'.includes(c)) { out.push(cur); cur = '' } }
    if (cur) out.push(cur)
    return out.reduce((a, l) => { if (a.length && l.length < 14) a[a.length - 1] += l; else a.push(l); return a }, []).map((l) => l.replace(/；$/, '。'))
  }
  /** A paragraph, or several when the text is too long to read as one. */
  A.prose = (s) => (String(s ?? '').length > (en() ? 220 : 110) ? A.lines(s) : [A.tidy(s)]).map((l) => `<p>${A.esc(l)}</p>`).join('')
  /** A long account as a list, one sentence per point. */
  A.points = (s) => { const l = A.lines(s); return l.length > 1 ? `<ul class="facts">${l.map((x) => `<li>${A.esc(x)}</li>`).join('')}</ul>` : `<p>${A.txt(s)}</p>` }
  const nil = (x) => x === null || x === undefined || Number.isNaN(x)
  A.nil = nil
  A.num = (x, d = 2) => (nil(x) ? '—' : x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }))
  A.sg = (x, d = 2) => (nil(x) ? '—' : `${+x.toFixed(d) > 0 ? '+' : +x.toFixed(d) < 0 ? '−' : ''}${A.num(Math.abs(x), d)}`)
  A.pc = (x, d = 2) => (nil(x) ? '—' : A.sg(x, d) + '%')
  A.tone = (x) => (nil(x) || Math.abs(x) < 0.005 ? '' : x > 0 ? 'up' : 'down')
  /** A signed percentage in the colour of its direction. */
  A.chg = (x, d = 2) => `<span class="${A.tone(x)}">${A.pc(x, d)}</span>`
  A.md = (d) => (d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : '')
  const MONTH = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
  A.month = (m) => (en() ? MONTH[m - 1] : `${m}月`)
  A.ymd = (d) => (!d ? '' : en() ? `${MONTH[d.slice(5, 7) - 1]} ${+d.slice(8, 10)}, ${d.slice(0, 4)}` : `${d.slice(0, 4)}/${+d.slice(5, 7)}/${+d.slice(8, 10)}`)
  A.weekday = (d) => (en() ? 'Sun Mon Tue Wed Thu Fri Sat'.split(' ') : '日一二三四五六')[new Date(d + 'T00:00:00Z').getUTCDay()]
  /** A Chinese industry or theme name with its English in brackets. */
  A.both = (zh) => { const e = !en() && WEEKLY.toc?.en?.[zh]; return `<b>${A.esc($n(zh))}</b>${e ? ` <span class="dimt">(${A.esc(e)})</span>` : ''}` }
  A.duo = (zh) => { const e = !en() && WEEKLY.toc?.en?.[zh]; return e ? `${zh} (${e})` : $n(zh) }
  const GLOSS = /\s*[(（]([A-Za-z][^)）]*)[)）]\s*/
  A.plain = (s) => (en() ? String(s ?? '') : String(s ?? '').replace(new RegExp(GLOSS, 'g'), '')) // drops an English gloss in brackets
  A.half = (s) => (en() ? GLOSS.exec(s)?.[1] ?? $n(s) : A.plain(s)) // one half of a name written as 中文 (English)
  /** A week in one line, and what became of the call made in it. */
  A.gist = (q) => (en() && (q.en?.head || q.en?.note)) || q.head || q.note || ''
  A.outcome = (weeks, q, out) => (en() && weeks[weeks.indexOf(q) + 1]?.en?.out) || out.note
  /** A source that a scan could not reach. */
  A.source = (s) => (en() ? Object.entries(WEEKLY.en?.sources ?? {}).reduce((t, [a, b]) => t.replaceAll(a, b), s) : s)

  // ---- small choices the reader makes, remembered in this browser when it allows it
  const KEY = 'weekly-ui'; let mem = {}
  try { mem = JSON.parse(localStorage.getItem(KEY)) || {} } catch { /* private window */ }
  A.ui = (k, d) => (k in mem ? mem[k] : d)
  A.set = (k, v) => { mem[k] = v; try { localStorage.setItem(KEY, JSON.stringify(mem)) } catch { /* not kept */ } }

  // ---- building blocks
  A.sec = (title, sub, body, tools = '') => `<section class="sec"><header><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${tools}</header>${body}</section>`
  A.seg = (key, opts, now, live = '') => `<div class="seg" role="group">${opts.map(([v, t]) => `<button type="button" data-ui="${key}" data-v="${A.esc(v)}" data-live-of="${live}" aria-pressed="${v === now}">${t}</button>`).join('')}</div>`
  A.chip = (t, tone = '') => (t ? `<span class="chip ${tone}">${A.esc(t)}</span>` : '')
  A.note = (t) => (t ? `<div class="note">${A.prose(t)}</div>` : '')
  A.none = (t) => `<p class="none">${t}</p>`
  /** A symbol, or whatever else stands for it, as a button that opens its close-up (App.card). of: the list in A.order that the reader can then go through. */
  A.see = (s, of, html = `<b>${A.esc(s)}</b>`, cls = 'op see', more = '') => `<button type="button" class="${cls}" data-card="${A.esc(s)}" data-of="${A.esc(of)}"${more}>${html}</button>`
  /** Part of a page that redraws by itself. */
  A.block = (id, f) => { A.live[id] = f; return `<div data-live="${id}">${f()}</div>` }

  /** Rows the reader has opened, as "table|row". They stay open while sorting, filtering or moving to another week. */
  const opened = new Set(), under = (n, html) => `<tr class="sub"><td colspan="${n}"><div class="in">${html}</div></td></tr>`
  A.toggle = (b) => {
    const k = b.dataset.open, tr = b.closest('tr'), i = k.indexOf('|'), on = !opened.has(k); opened[on ? 'add' : 'delete'](k); b.setAttribute('aria-expanded', on); tr.classList.toggle('open', on)
    if (on) tr.insertAdjacentHTML('afterend', A.inner[k.slice(0, i)](k.slice(i + 1))); else tr.nextElementSibling?.remove()
  }

  /** cols: {t: heading, f: row => html, v: row => sort value, c: class, tip}. A column without v cannot be sorted by.
   *  inner: {key: row => name, body: row => html, tip: row => text} makes every row open to show what is behind it.
   *  card: row => symbol makes every row open that symbol up close; A.order keeps them in the order on screen. order: the same, for a table where only some cell does. */
  A.table = ({ id, cols, rows, sort, dir = -1, limit = 0, cls = '', live, unit = $t('檔'), mark, inner, card, order = card }) => {
    if (inner) A.inner[id] = (key) => { const r = rows.find((q) => inner.key(q) === key); return r ? under(cols.length, inner.body(r)) : '' }
    const line = (r) => {
      const k = inner && `${id}|${inner.key(r)}`, on = !!k && opened.has(k), c = [mark?.(r) && 'now', (k || card) && 'has', on && 'open'].filter(Boolean).join(' '), cell = (q, i) => (card && !i ? A.see(card(r), id, q.f(r)) : k && !i ? `<button type="button" class="op" data-open="${A.esc(k)}" aria-expanded="${on}" data-tip="${A.esc(inner.tip(r))}">${q.f(r)}</button>` : q.f(r))
      return `<tr${c ? ` class="${c}"` : ''}>${cols.map((q, i) => `<td class="${q.c ?? ''}">${cell(q, i)}</td>`).join('')}</tr>${on ? A.inner[id](inner.key(r)) : ''}`
    }
    const kept = `${id}-${cols.length}`, [k, way] = A.ui(`sort-${kept}`, [sort, dir]), col = cols[k], by = col?.v
    const list = by ? [...rows].sort((a, b) => { const x = by(a), y = by(b); return nil(x) ? 1 : nil(y) ? -1 : (x < y ? -1 : x > y ? 1 : 0) * way }) : rows, show = limit ? Math.max(limit, A.ui(`more-${id}`, 0)) : list.length; if (order) A.order[id] = list.map(order)
    const head = cols.map((c, i) => `<th class="${c.c ?? ''}"${c.tip ? ` data-tip="${A.esc(c.tip)}"` : ''}${by && i === k ? ` aria-sort="${way < 0 ? 'descending' : 'ascending'}"` : ''}>${c.v ? `<button type="button" data-sort="${kept}" data-i="${i}" data-dir="${i === k ? -way : c.up ? 1 : -1}" data-live-of="${live ?? ''}">${c.t}</button>` : c.t}</th>`).join('')
    return `<div class="tw${inner ? ' box' : ''}"><table class="${cls}"><thead><tr>${head}</tr></thead><tbody>${list.slice(0, show).map(line).join('')}</tbody></table></div>${list.length > show ? `<button type="button" class="more" data-more="${id}" data-n="${show + 50}" data-live-of="${live ?? ''}">${$t('再顯示 {0} {1}（共 {2}）', Math.min(50, list.length - show), unit, list.length)}</button>` : ''}`
  }
  /** One shaded cell; p from 0 to 100. */
  A.heat = (p, t, tip = '', hue = '') => (nil(p) ? '<i class="hc na"></i>' : `<i class="hc ${hue} ${p >= 58 ? 'hi' : ''}" style="--p:${Math.max(0, Math.min(100, p)).toFixed(0)}"${tip ? ` data-tip="${A.esc(tip)}"` : ''}>${t}</i>`)

  /** What a report's condition refers to: the last close or reading of the week. */
  A.value = (scan, m) => scan?.tick?.[m]?.c ?? scan?.read?.[m]?.[0] ?? null
  /** Every daily close of the week, where the scan keeps them. Same rule as scripts/lib/cond.mjs. */
  const daily = (scan, m) => (scan.tick?.[m]?.dc ?? scan.wk?.[{ VIX: 'vix', '10Y': 'y10', '2Y': 'y2', HY: 'hy' }[m]] ?? []).filter((v) => !nil(v))
  const OPS = { '>': (a, b) => a > b, '>=': (a, b) => a >= b, '<': (a, b) => a < b, '<=': (a, b) => a <= b }, RATE = new Set(['10Y', '2Y', '30Y', 'REAL10', 'HY', 'IG'])
  /** {now, met, ever, gap}: ever is whether any day of the week closed past the line; gap is how far the last value is from it, as text. */
  A.judge = (scan, c) => { const now = c && OPS[c.op] ? A.value(scan, c.m) : null; if (nil(now)) return null; return { now, met: OPS[c.op](now, c.v), ever: daily(scan, c.m).some((v) => OPS[c.op](v, c.v)), gap: RATE.has(c.m) ? $t('{0} 個基點', Math.abs(Math.round((c.v - now) * 100))) : /^(P20|P50|P200|LEAD)$/.test(c.m) ? $t('{0} 個百分點', A.num(Math.abs(c.v - now), 1)) : `${A.num(Math.abs(100 * (c.v / now - 1)), 1)}%`, far: RATE.has(c.m) ? Math.abs(c.v - now) * 20 : Math.abs(100 * (c.v / now - 1)) } }
  /** Sets the language, and the labels that depend on it. */
  A.speak = (lang) => {
    A.lang = lang; A.gap = en() ? ' ' : ''
    A.zh = { state: { washout: $t('超跌'), weak: $t('偏弱'), mixed: $t('中性'), strong: $t('強勢') }, quad: { lead: $t('領先'), weak: $t('轉弱'), lag: $t('落後'), imp: $t('改善') }, kind: { add: $t('加碼'), hold: $t('持有'), trim: $t('減碼'), watch: $t('觀望') } }
    A.METRIC = { '10Y': $t('10 年期殖利率'), '2Y': $t('2 年期殖利率'), '30Y': $t('30 年期殖利率'), REAL10: $t('10 年期實質利率'), HY: $t('高收益債利差'), IG: $t('投資級利差'), VIX: 'VIX', VIX3M: 'VIX3M', DXY: $t('美元指數'), BRENT: $t('布蘭特原油'), WTI: $t('WTI 原油'), BTC: $t('比特幣'), P20: $t('站上 20 日線比例'), P50: $t('站上 50 日線比例'), P200: $t('站上 200 日線比例'), LEAD: $t('領先股占比'), SCORE: $t('板塊分數') }
    A.OPS = { '>': $t('站上'), '>=': $t('升到'), '<': $t('跌破'), '<=': $t('跌到') }
  }
  A.level = (m, v) => (RATE.has(m) ? `${A.num(v, 2)}%` : /^(P20|P50|P200|LEAD)$/.test(m) ? `${A.num(v, 1)}%` : v.toLocaleString('en-US', { maximumFractionDigits: 2 }))
  return A
})()
