// The shell: masthead with the 52-week ribbon, tabs, week switching, and every click and hover.
(async () => {
  const { esc, num, pc, ymd, md, nil, $t, $n } = App, W = window.WEEKLY, $ = (s, r = document) => r.querySelector(s)
  const TABS = () => [['overview', $t('總覽')], ['events', $t('事件')], ['market', $t('大市')], ['rotation', $t('輪動')], ['leaders', $t('領先股')], ['macro', $t('宏觀')], ['bubble', $t('泡沫評分')], ['watch', $t('觀察')], ['plan', cur?.carry ? $t('本週計劃') : $t('下週計劃')], ['history', $t('歷史')]]
  let cur = null, want = '', turn = 0 // want and turn: only the last click counts when files arrive out of order

  // ---- files: plain script tags, because a page opened from disk may not fetch. V: the version index.html asks for, the same for all
  const V = new URL(document.currentScript.src).search, load = (src) => new Promise((ok) => { const s = document.createElement('script'); s.src = src + V; s.onload = () => ok(true); s.onerror = () => ok(false); document.head.append(s) }), asked = {}, done = new Set(), once = (src) => (asked[src] ??= load(src).then((ok) => (done.add(src), ok)))
  const lists = (w) => [`data/weeks/${w}.stocks.js`, 'data/names.js'], stocks = (w) => Promise.all(lists(w).map(once)).then(() => W.weeks[w]?.stocks) // the stocks behind the tables of the market and rotation pages
  const charts = (w) => `data/weeks/${w}.charts.js`
  const week = (w) => { const e = W.toc.weeks.find((q) => q.w === w); return !e ? Promise.resolve({}) : Promise.all([e.scan && once(`data/weeks/${w}.scan.js`), e.report && once(`data/weeks/${w}.report.js`), App.lang === 'en' && e.en && once(`data/weeks/${w}.report.en.js`)]).then(() => W.weeks[w] ?? {}) }
  /** A week's report in the language on screen; Chinese when there is no English for it. */
  const report = (q) => (App.lang === 'en' && q.report && q.english ? App.inEnglish(q.report, q.english) : q.report)
  /** What of the last report still holds in a week that has none yet: the plan, its levels and conditions, the watchlist and the dates to come. What it says about its own week does not. */
  const carried = (r, s) => ({ ...r, notes: {}, dataNote: '', calendar: r.calendar?.filter((c) => c.d > (s?.asof ?? '')), macro: { ...r.macro, whatHappened: [], events: [], plan: [] }, tradingPlan: r.tradingPlan && { ...r.tradingPlan, lastWeekOutcome: null } })

  // ---- language: labels and pages are built again, then the page on screen is drawn again where it was
  const speak = async (lang) => {
    want = lang; if (lang === 'en') await once('assets/en.js'); if (want !== lang) return
    App.speak(lang === 'en' && W.en ? 'en' : 'zh'); App.pages(); document.documentElement.lang = App.lang === 'en' ? 'en' : 'zh-Hant'; document.documentElement.classList.add('ready')
    for (const el of document.querySelectorAll('[data-t]')) el.innerHTML = $t(el.zh ??= el.innerHTML)
    for (const el of document.querySelectorAll('[data-l]')) el.setAttribute('aria-label', $t(el.zh ??= el.getAttribute('aria-label')))
    $('#lang select').value = App.lang
  }

  // ---- masthead
  const ribbon = (width) => {
    const L = W.long; if (!L || !width) return ''
    const n = width < 640 ? 26 : 52, last = L.w.length, from = Math.max(0, last - n), ws = L.w.slice(from), p = L.v.p50.slice(from), c = L.v.spy.slice(from), H = 92, top = 20, base = 72, cw = width / ws.length, lo = Math.min(...c), hi = Math.max(...c), py = (v) => top + 7 + (1 - (v - lo) / (hi - lo)) * (base - top - 14), have = new Set(W.toc.weeks.map((q) => q.w)), sel = ws.indexOf(cur.w)
    const cells = ws.map((w, i) => `<rect class="${have.has(w) ? 'go' : 'gone'}" data-w="${w}" x="${(i * cw).toFixed(1)}" width="${(cw - 1.5).toFixed(1)}" y="${top}" height="${base - top}" style="--p:${p[i] ?? 0}"/>`).join('')
    const months = ws.map((w, i) => [w, i]).filter(([w, i]) => i && w.slice(5, 7) !== ws[i - 1].slice(5, 7)).filter(([w], i) => width > 900 || i % 2 === 0).map(([w, i]) => `<text x="${(i * cw > width - 34 ? width : i * cw).toFixed(1)}" y="${H - 5}"${i * cw > width - 34 ? ' text-anchor="end"' : ''}>${+w.slice(5, 7) === 1 ? w.slice(0, 4) : App.month(+w.slice(5, 7))}</text>`).join('')
    const x = sel * cw, mid = Math.max(16, Math.min(width - 16, x + cw / 2)); return `<svg width="${width}" height="${H}" viewBox="0 0 ${width} ${H}" role="img" aria-label="${$t('近 {0} 週：顏色是站上 50 日線的比例，線是 SPY', n)}">${cells}<path d="${c.map((v, i) => `${i ? 'L' : 'M'}${((i + 0.5) * cw - 0.75).toFixed(1)} ${py(v).toFixed(1)}`).join('')}" class="w0"/><path d="${c.map((v, i) => `${i ? 'L' : 'M'}${((i + 0.5) * cw - 0.75).toFixed(1)} ${py(v).toFixed(1)}`).join('')}" class="w1"/>${months}${sel >= 0 ? `<rect class="sel" x="${(x - 1.5).toFixed(1)}" width="${(cw + 1.5).toFixed(1)}" y="${top - 2.5}" height="${base - top + 5}"/><text x="${mid.toFixed(1)}" y="${top - 8}" text-anchor="middle" class="selt">${md(cur.w)}</text>` : ''}</svg>`
  }
  const shell = () => {
    const x = cur, i = W.toc.weeks.findIndex((q) => q.w === x.w), a = W.toc.weeks[i - 1]?.w, b = W.toc.weeks[i + 1]?.w, S = x.S
    $('#when').innerHTML = `<button type="button" data-go="${a ?? ''}" ${a ? '' : 'disabled'} aria-label="${$t('上一週')}">‹</button><select id="pickw" aria-label="${$t('選擇哪一週')}">${[...W.toc.weeks].reverse().map((q) => `<option value="${q.w}"${q.w === x.w ? ' selected' : ''}>${q.part ? $t('{0}（未完）', ymd(q.w)) : ymd(q.w)}</option>`).join('')}</select><button type="button" data-go="${b ?? ''}" ${b ? '' : 'disabled'} aria-label="${$t('下一週')}">›</button>`
    $('#asof').textContent = !S ? '' : S.part ? $t('到 {0} 收市，本週第 {1} 天', ymd(S.asof), S.days.length) : $t('{0} 至 {1}，{2} 個交易日', ymd(S.days[0]), ymd(S.asof), S.days.length)
    $('#ribbon').innerHTML = ribbon($('#ribbon').clientWidth || wide)
    $('#tabs').innerHTML = TABS().map(([k, t]) => `<a href="#${x.w}/${k}"${k === x.tab ? ' aria-current="page"' : ''}>${t}</a>`).join(''); const on = $('#tabs [aria-current]'), bar = $('#tabs'); if (on) bar.scrollLeft = on.offsetLeft - bar.clientWidth / 2 + on.clientWidth / 2
  }
  const warn = (x) => {
    const m = []; if (App.lang === 'en' && x.R && x.R === x.now.report) m.push('The written commentary for this week is only available in Chinese. Numbers, tables and charts are in English.'); if (x.R?.dataNote) m.push(App.txt(x.R.dataNote)); if (x.S?.missing?.length) { const l = esc(x.S.missing.map(App.source).join($t('；'))); m.push(x.S.missing.every((q) => /沿用|改用/.test(q)) ? $t('這次掃描取不到：{0}。', l) : $t('這次掃描取不到：{0}。相關的圖會是空的。', l)) }
    if (x.e.report && !x.R) m.push($t('data/weeks/{0}.report.js 讀不到，多數是格式有錯。執行 node scripts/weekly.mjs check 會指出哪一行。', x.w))
    const last = W.toc.weeks.at(-1), old = x.w === last.w && Date.now() - Date.parse((last.asof ?? x.w) + 'T21:00:00Z') > (last.part ? 4.5 : 9) * 864e5; if (old) m.push(last.part ? $t('數字停在 {0}，平日的自動更新可能停了。可以執行 node scripts/weekly.mjs scan，或到 GitHub 的 Actions 頁看看。', ymd(last.asof)) : $t('最新一週是 {0}，已經超過一週沒有更新。在 Claude Code 執行 /weekly-update 就會更新。', ymd(x.w)))
    const from = x.carry && `<a href="#${x.carry}/${x.tab}">${ymd(x.carry)}</a>`
    return (from ? `<p class="carry">${x.S?.part ? $t('數字到 {0} 收市。文字和計劃是 {1} 的週報寫的。', md(x.S.asof), from) : $t('這一週的分析還沒寫，文字和計劃是 {0} 的週報寫的。在 Claude Code 執行 /weekly-update 就會寫新的。', from)}</p>` : '') + m.map((t) => `<p class="alert">${t}</p>`).join('')
  }
  const draw = (keep) => {
    const y = scrollY, page = $('#page'); App.live = {}; App.inner = {}; hide()
    try { page.innerHTML = cur.S ? warn(cur) + App.tabs[cur.tab](cur) : warn(cur) + `<p class="none">${$t('找不到 {0} 的數字。執行 node scripts/weekly.mjs scan --week={1} 可以補算。', ymd(cur.w), cur.w)}</p>` } catch (e) { console.error(e); page.innerHTML = `<p class="alert">${$t('這一頁畫不出來：{0}', esc(e.message))}</p>` }
    Charts.mount(page); Charts.sweep(); if (App.zoom) fill(); shell(); document.title = $t('{0}，{1}｜美股週報', TABS().find((t) => t[0] === cur.tab)[1], ymd(cur.w)); scrollTo(0, keep ? y : Math.min(y, page.offsetTop - $('#tabs').offsetHeight))
  }
  const route = async () => {
    const mine = ++turn, ws = W.toc.weeks, [a, b] = location.hash.slice(1).split('/'), i = Math.max(0, ws.some((q) => q.w === a) ? ws.findIndex((q) => q.w === a) : ws.length - 1), e = ws[i], pe = ws[i - 1], tab = App.tabs[b] ? b : 'overview'
    const from = !e.report && i === ws.length - 1 ? ws.findLast((q) => q.report) : null // the newest week has nothing written before the weekend: until then the last report stands
    const [now, old, was, K] = await Promise.all([week(e.w), pe ? week(pe.w) : {}, from && week(from.w), (tab === 'rotation' || tab === 'market') && e.stocks ? stocks(e.w) : tab === 'overview' ? once('data/days.js') : tab === 'history' && W.toc.record ? once('data/record.js') : null]), same = cur && cur.w === e.w && cur.tab === tab; if (mine !== turn) return; if (cur && cur.tab !== tab) zoom(false)
    if (tab === 'leaders' && e.stocks) stocks(e.w) // ready by the time one is clicked
    const last = from && report(was); card.close(); cur = { w: e.w, e, pe, tab, K, now, S: now.scan, R: last ? carried(last, now.scan) : report(now), carry: last ? from.w : null, PS: old.scan, PR: last ? undefined : report(old), toc: W.toc, L: W.long, li: W.long ? W.long.w.indexOf(e.w) : -1 }; draw(same)
    // the week's own charts: ready by the time one is clicked, and the buy points are worked out from them, those of the reader's own from the price files
    if (/leaders|watch|plan/.test(tab)) { const l = [e.charts && charts(e.w), tab === 'plan' && W.toc.record && 'data/record.js', ...(tab === 'plan' ? Object.keys(App.ui('plans', {})).filter((s) => !leads(s)).flatMap((s) => [prices(s), 'data/names.js']) : [])].filter((f) => f && !done.has(f)); if (l.length) { await Promise.all(l.map(once)); if (mine === turn) fresh() } }
  }

  /** Draws again the parts that had to wait for a file. */
  const fresh = () => { for (const id of Object.keys(App.live).filter((k) => k === 'buys' || k.startsWith('fo-'))) { const box = $(`[data-live="${id}"]`); if (box) box.innerHTML = App.live[id]() } }
  /** The daily chart over the whole window, and back. App.zoom is the height it gets, or 0. */
  let back = 0
  const zoom = (on) => { if (on) back = scrollY; App.zoom = on ? innerHeight : 0; document.documentElement.classList.toggle('zoom', on) }
  const fill = () => { const box = $('[data-live="day"]'), h = box && Math.round(innerHeight - box.querySelector('.hang').getBoundingClientRect().top - 12); if (box && h !== App.zoom) { App.zoom = h; box.innerHTML = App.live.day(); Charts.mount(box); Charts.sweep() } }
  addEventListener('resize', () => { if (App.zoom) fill() })

  // ---- a stock or an ETF up close, and on to the next one in the list it was opened from
  const card = $('#card'); let row = null
  /** The files with a symbol's days: five years of the few in data/days.js, two years of everything else, and for a leader or a symbol of the watchlist also the week's own file. */
  const leads = (s) => cur.S.stocks.some((r) => r.s === s), prices = (s) => `data/prices/${Volume.nameOf(Volume.shelf(s))}.js`, days = (s) => (W.toc.days?.includes(s) ? ['data/days.js'] : [cur.e.charts && (leads(s) || W.toc.watch.some((r) => r.t === s)) && charts(cur.w), prices(s)].filter(Boolean))
  /** And with what the close-up says about it. */
  const files = (s) => [...new Set([...days(s), prices(s)]), ...(leads(s) || !cur.e.stocks || cur.S.etfs.some((r) => r.s === s) ? [] : lists(cur.w))], due = (l) => l.some((f) => !done.has(f))
  App.waiting = (s) => due(days(s))
  const put = () => { card.innerHTML = App.card(cur, row.list[row.i], [row.i + 1, row.list.length]); card.append(tip); Charts.mount(card); Charts.sweep() }
  const flip = async (i) => {
    const mine = (row = { ...row, i }), l = files(row.list[i]); hide(); put(); card.scrollTop = 0; if (due(l)) { await Promise.all(l.map(once)); if (row !== mine || !card.open) return; put() }
    if (App.tall) grow(); const next = row.list[i + 1]; if (next) files(next).forEach(once)
  }
  /** Its chart over the whole window, and back. */
  const tall = (on) => { App.tall = on ? innerHeight : 0; card.classList.toggle('tall', on); put(); if (on) grow(); card.scrollTop = 0; $('[data-tall]', card)?.focus({ preventScroll: true }) }
  const grow = () => { const el = $('.chart', card), h = el && Math.round(innerHeight - el.getBoundingClientRect().top - 12); if (el && h !== App.tall) { App.tall = h; put() } }
  addEventListener('resize', () => { if (App.tall && card.open) grow() })
  const step = (n) => { const i = row.i + n; if (!n) return card.close(); if (i < 0 || i >= row.list.length) return; flip(i); (card.querySelector(`[data-step="${n}"]:enabled`) ?? card.querySelector('[data-step="0"]')).focus({ preventScroll: true }) }
  card.addEventListener('close', () => { if (card.open) return; hide(); App.tall = 0; card.classList.remove('tall'); document.body.append(tip); card.innerHTML = ''; App.plan = null; Charts.sweep(); fresh() })
  card.addEventListener('scroll', () => hide()); card.addEventListener('click', (ev) => { if (ev.target === card) card.close() }) // beside it

  // ---- clicks
  const again = (el) => { const id = el.dataset.liveOf, box = id && document.querySelector(`[data-live="${id}"]`); if (box) { box.innerHTML = App.live[id](); Charts.mount(box); Charts.sweep() } else draw(true) }
  let finger = false; document.addEventListener('pointerdown', (e) => { finger = e.pointerType === 'touch' }, true)
  document.addEventListener('click', async (ev) => {
    if (finger && ev.target.closest('.ck[data-tip]')) return // a finger has no other way to read what a box says
    const el = ev.target.closest('button,a,rect.go') ?? (getSelection().isCollapsed ? ev.target.closest('.has')?.querySelector('.op, [data-card]') : null); if (!el || el.tagName === 'A') return; const d = el.dataset
    if (d.go) location.hash = `${d.go}/${cur.tab}`
    else if (d.w) location.hash = `${d.w}/${cur.tab}`
    else if (d.ui) { App.set(d.ui, d.v); again(el) }
    else if (d.sort) { App.set(`sort-${d.sort}`, [+d.i, +d.dir]); again(el) }
    else if (d.open) { App.toggle(el); hide() }
    else if (d.card) { const list = App.order[d.of]; delete App.views.card; card.showModal(); row = { list }; flip(list.indexOf(d.card)) }
    else if (d.tall !== undefined) tall(!App.tall)
    else if (d.step) step(+d.step)
    else if (d.span) { const v = App.views[d.view]; App.set(d.key, d.span); home(Object.assign(v, { on: d.span, span: +d.days })) }
    else if (d.planon !== undefined) { App.set('plan', !App.ui('plan', true)); put(); if (App.tall) grow(); $('[data-planon]', card).focus({ preventScroll: true }) }
    else if (d.line) { App.set('line', +d.line); App.plan.clear(); replan() }
    else if (d.unplan !== undefined) { App.plan.clear(); replan() }
    else if (d.mine !== undefined) { App.plan.set('buy', App.plan.close); replan() }
    else if (d.zoom !== undefined) { zoom(!App.zoom); draw(true); if (!App.zoom) scrollTo(0, back); $('[data-zoom]').focus({ preventScroll: true }) }
    else if (d.rest !== undefined) { el.closest('.in').classList.add('full'); hide() }
    else if (d.more) { App.set(`more-${d.more}`, +d.n); again(el) }
    else if (d.pick) { const p = App.ui('rpick', []); App.set('rpick', p.includes(d.pick) ? p.filter((s) => s !== d.pick) : [...p, d.pick]); draw(true) }
    else if (d.all) { const l = [...document.querySelectorAll(d.all)], open = l.some((q) => !q.open); l.forEach((q) => { q.open = open }); el.textContent = open ? $t('全部收起') : $t('全部展開') }
    else if (d.copy !== undefined) { const say = (t) => { const was = el.textContent; el.textContent = t; setTimeout(() => { el.textContent = was }, 1600) }; try { await navigator.clipboard.writeText(d.copy); say($t('已複製')) } catch { const t = document.createElement('textarea'); t.value = d.copy; document.body.append(t); t.select(); say(document.execCommand('copy') ? $t('已複製') : $t('複製不到')); t.remove() } }
    else if (el.id === 'theme') { const now = matchMedia('(prefers-color-scheme: dark)').matches, t = (document.documentElement.dataset.theme || (now ? 'dark' : 'light')) === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; App.set('theme', t) }
  })
  document.addEventListener('change', async (ev) => {
    const el = ev.target; if (el.id === 'pickw') location.hash = `${el.value}/${cur.tab}`
    else if (el.closest('#lang')) { App.set('lang', el.value); await speak(el.value); route() }
    else if (el.dataset.price) { const n = parseFloat(el.value.replace(/[^\d.]/g, '')), bad = App.plan.set(el.dataset.price, n); replan(bad && { k: el.dataset.price, v: el.value, t: bad }) }
    else if (el.dataset.risk !== undefined) { App.set('risk', parseFloat(el.value.replace(/[^\d.]/g, '')) || 0); replan() }
    else if (el.dataset.done) { const k = `done-${el.dataset.done}`, i = +el.dataset.i, l = App.ui(k, []); App.set(k, el.checked ? [...l, i] : l.filter((q) => q !== i)) }
    else if (el.tagName === 'SELECT' && el.dataset.ui) { App.set(el.dataset.ui, el.value); again(el) }
  })
  document.addEventListener('input', (ev) => { const el = ev.target; if (el.type !== 'search') return; App.set(el.dataset.ui, el.value); const at = el.selectionStart; again(el); const n = document.querySelector(`input[data-ui="${el.dataset.ui}"]`); n.focus(); n.setSelectionRange(at, at) })
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && App.zoom) return $('[data-zoom]').click(); if (card.open) { if (ev.key === 'Escape' && App.tall) { ev.preventDefault(); return tall(false) } const n = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (n && ev.target.tagName !== 'INPUT') { ev.preventDefault(); step(n) } return } if (/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName) || ev.metaKey || ev.ctrlKey || ev.altKey) return; const b = $(ev.key === 'ArrowLeft' ? '#when button:first-of-type' : ev.key === 'ArrowRight' ? '#when button:last-of-type' : '#none'); if (b && !b.disabled) { ev.preventDefault(); b.click() } })

  // ---- charts that can be moved through: drag one to the side; zoom with the wheel or two fingers; a double click brings the chosen stretch back.
  // On the page the wheel scrolls, until the chart has been clicked. It is the page's again once the pointer leaves the chart. In a close-up, over the whole window or with Ctrl the wheel zooms at once.
  const held = new Map(), chartAt = (e) => e.target.closest?.('.chart[data-move]'); let armed = null, frame = 0
  const arm = (el) => { armed?.classList.remove('armed'); armed = el; armed?.classList.add('armed') }
  /** Draws again what shows a stretch: its charts, the numbers that go with them (the block with a T behind the name) and the buttons. */
  const redraw = (v) => { for (const el of Charts.twins(v)) Charts.redraw(el); const t = $(`[data-live="${v.id}T"]`); if (t) t.innerHTML = App.live[`${v.id}T`](); for (const b of document.querySelectorAll(`[data-view="${v.id}"]`)) b.setAttribute('aria-pressed', !v.free && b.dataset.span === v.on) }
  const home = (v) => { if (v.home) { hide(); return redraw(v.home()) } const len = Math.min(v.n - v.from, v.span); hide(); redraw(Object.assign(v, { a: v.n - len, b: v.n, free: false })) }
  const shift = (el, how) => { if (!Charts.move(el, how)) return; hide(); frame ||= requestAnimationFrame(() => { frame = 0; if (el.isConnected) redraw(Charts.viewOf(el)) }) }
  Charts.wheel = (e) => {
    const el = e.currentTarget, u = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1, dy = e.deltaY * u, pinch = e.ctrlKey || e.metaKey; if (!(pinch || App.zoom || armed === el || card.contains(el))) return; e.preventDefault()
    shift(el, Math.abs(e.deltaX) > Math.abs(e.deltaY) ? { by: -e.deltaX * u, y: 0 } : { zoom: Math.exp(pinch ? Math.max(-20, Math.min(20, dy)) * 0.01 : Math.max(-150, Math.min(150, dy)) * 0.0015), x: e.clientX - el.getBoundingClientRect().left, y: e.clientY - el.getBoundingClientRect().top })
  }
  document.addEventListener('pointerdown', (e) => { const el = chartAt(e); if (!el || e.button) return; held.set(e.pointerId, { el, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); if (e.pointerType === 'mouse') { arm(el); e.target.setPointerCapture?.(e.pointerId) } })
  document.addEventListener('pointermove', (e) => {
    const h = held.get(e.pointerId); if (!h) { if (armed && chartAt(e) !== armed) arm(null); return }
    const o = [...held.values()].find((q) => q !== h && q.el === h.el), far = (p) => Math.max(24, Math.hypot(p.x - o.x, p.y - o.y)), to = { x: e.clientX, y: e.clientY }
    if (o) { h.go = o.go = true; const r = h.el.getBoundingClientRect(); shift(h.el, { zoom: far(h) / far(to), by: (to.x - h.x) / 2, up: (to.y - h.y) / 2, x: (to.x + o.x) / 2 - r.left, y: (to.y + o.y) / 2 - r.top }) } else if (h.go || Math.abs(to.x - h.x0) > 4 || (Charts.viewOf(h.el)?.move && Math.abs(to.y - h.y0) > 4)) { h.go = true; h.el.classList.add('drag'); shift(h.el, { by: to.x - h.x, up: to.y - h.y }) } else return
    Object.assign(h, to)
  })
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, (e) => { held.get(e.pointerId)?.el.classList.remove('drag'); held.delete(e.pointerId) })
  document.addEventListener('dblclick', (e) => { const el = chartAt(e); if (el) home(Charts.viewOf(el)) })

  // ---- the trade plan of a close-up: its prices are typed in under the chart, or dragged up and down on it
  /** Brings a part of the page up to date in place, so that a field keeps the cursor and a button its click. a: what is there, b: what it should be. */
  const morph = (a, b) => {
    if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return }
    for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value); for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name)
    if (a.tagName === 'INPUT') { a.value = b.getAttribute('value') ?? ''; return }
    const p = [...a.childNodes], q = [...b.childNodes]; if (p.length === q.length && p.every((c, i) => c.nodeName === q[i].nodeName)) p.forEach((c, i) => morph(c, q[i])); else a.innerHTML = b.innerHTML
  }
  /** Shows the plan as it is now. slip: a price that was refused, {k, v: what was typed, t: why}. */
  const replan = (slip = null) => { App.plan.slip = slip; hide(); redraw(App.views.card); const now = $('[data-live="cardP"] > div', card), t = document.createElement('template'); if (now) { t.innerHTML = App.live.cardP(); morph(now, t.content.firstElementChild) } }
  let pull = null, later = 0
  document.addEventListener('pointerdown', (e) => {
    const g = e.target.closest?.('.grip'); if (!g || e.button) return; e.preventDefault(); e.stopPropagation(); hide()
    const el = g.closest('.chart'), k = g.dataset.k, v = Charts.viewOf(el), at = Charts.scaleOf(el); v.hold = at; g.setPointerCapture(e.pointerId); el.classList.add('pull') // the scale stands still until it is let go
    pull = { id: e.pointerId, el, k, v, at, y: Math.max(at.top, Math.min(at.bottom, at.top + ((at.hi - App.plan.now()[k]) / (at.hi - at.lo)) * (at.bottom - at.top))) - e.clientY }
  }, true)
  document.addEventListener('pointermove', (e) => { if (pull?.id !== e.pointerId) return; const { at, k, y } = pull, p = Charts.priceAt(at, y + e.clientY); if (!App.plan.set(k, p)) later ||= requestAnimationFrame(() => { later = 0; if (App.plan) replan() }) })
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, (e) => { if (pull?.id !== e.pointerId) return; const { el, v } = pull; pull = null; delete v.hold; el.classList.remove('pull'); if (App.plan) replan() })

  // charts inside a closed row have no width yet, and those of the watchlist no files either
  document.addEventListener('toggle', async (ev) => {
    if (!ev.target.open) return; Charts.mount(ev.target); const box = $('[data-live^="h-"]', ev.target), s = box?.dataset.live.slice(2); if (!box || $('.chart', box)) return
    await Promise.all(days(s).map(once)); if (box.isConnected && !$('.chart', box)) { box.innerHTML = App.live[`h-${s}`](); Charts.mount(box); Charts.sweep() }
  }, true)

  // ---- hover: one tooltip for charts and for anything with data-tip
  const tip = $('#tip'); let on = null
  const hide = () => { tip.hidden = true; if (on) { Charts.leave(on); on = null } }
  const show = (html, e) => { tip.innerHTML = html; tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight, x = e.clientX + 16 + w > innerWidth ? e.clientX - w - 14 : e.clientX + 16; tip.style.left = `${Math.max(6, x)}px`; tip.style.top = `${Math.max(6, Math.min(innerHeight - h - 6, e.clientY - h / 2))}px` }
  const move = (e) => {
    if (held.get(e.pointerId)?.go || pull) return
    if (e.target.closest?.('.grip')) { const c = e.target.closest('.chart'); Charts.leave(c); on = c; return show(`<p>${$t('上下拖動可以改價')}</p>`, e) }
    const c = e.target.closest?.('.chart'), t = e.target.closest?.('[data-tip]'), w = e.target.closest?.('#ribbon rect[data-w]'); if (on && on !== c) Charts.leave(on); on = c
    if (c) { const h = Charts.hover(c, e); return h ? show(h, e) : void (tip.hidden = true) }
    if (w) { const i = W.long.w.indexOf(w.dataset.w), q = W.toc.weeks.find((k) => k.w === w.dataset.w), s = W.long.v; return show(`<h6>${ymd(w.dataset.w)}</h6>${Charts.row('', 'SPY', `${num(s.spy[i])} ${App.chg(100 * (s.spy[i] / s.spy[i - 1] - 1))}`)}${Charts.row('', $t('站上 50 日線'), `${num(s.p50[i], 0)}%`)}${q ? `<p>${App.txt(App.gist(q))}</p>` : ''}`, e) }
    if (t) return show(t.dataset.tip.split('\n').map((l) => `<p>${esc(l)}</p>`).join(''), e)
    tip.hidden = true
  }
  document.addEventListener('pointermove', move); document.addEventListener('pointerdown', move); document.addEventListener('scroll', hide, { passive: true }); document.documentElement.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hide() }) // a tapped tooltip stays until the next tap or scroll

  // ---- start
  await speak(App.ui('lang', 'zh'))
  if (!W.toc?.weeks?.length) { $('#page').innerHTML = `<p class="alert">${$t('讀不到 data/index.js。確認整個資料夾都下載了，再執行 node scripts/weekly.mjs scan。')}</p>`; return }
  addEventListener('hashchange', route); let wide = 0; new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (cur && w !== wide) { wide = w; $('#ribbon').innerHTML = ribbon(w) } }).observe($('#ribbon')); route()
})()
