// The shell: masthead with the 52-week ribbon, tabs, week switching, and every click and hover.
(async () => {
  const { esc, num, pc, ymd, md, nil, $t, $n } = App, W = window.WEEKLY, $ = (s, r = document) => r.querySelector(s)
  const TABS = () => [['overview', $t('總覽')], ['events', $t('事件')], ['market', $t('大市')], ['rotation', $t('輪動')], ['leaders', $t('領先股')], ['macro', $t('宏觀')], ['bubble', $t('泡沫評分')], ['holdings', $t('持倉')], ['plan', $t('下週計劃')], ['history', $t('歷史')]]
  let cur = null, want = '', turn = 0 // want and turn: only the last click counts when files arrive out of order

  // ---- files: plain script tags, because a page opened from disk may not fetch. V: the version index.html asks for, the same for all
  const V = new URL(document.currentScript.src).search, load = (src) => new Promise((ok) => { const s = document.createElement('script'); s.src = src + V; s.onload = () => ok(true); s.onerror = () => ok(false); document.head.append(s) }), asked = {}, done = new Set(), once = (src) => (asked[src] ??= load(src).then((ok) => (done.add(src), ok)))
  const lists = (w) => [`data/weeks/${w}.stocks.js`, 'data/names.js'], stocks = (w) => Promise.all(lists(w).map(once)).then(() => W.weeks[w]?.stocks) // the stocks behind the tables of the market and rotation pages
  const charts = (w) => `data/weeks/${w}.charts.js`
  const week = (w) => { const e = W.toc.weeks.find((q) => q.w === w); return !e ? Promise.resolve({}) : Promise.all([e.scan && once(`data/weeks/${w}.scan.js`), e.report && once(`data/weeks/${w}.report.js`), App.lang === 'en' && e.en && once(`data/weeks/${w}.report.en.js`)]).then(() => W.weeks[w] ?? {}) }
  /** A week's report in the language on screen; Chinese when there is no English for it. */
  const report = (q) => (App.lang === 'en' && q.report && q.english ? App.inEnglish(q.report, q.english) : q.report)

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
    const months = ws.map((w, i) => [w, i]).filter(([w, i]) => i && w.slice(5, 7) !== ws[i - 1].slice(5, 7)).filter(([w], i) => width > 900 || i % 2 === 0).map(([w, i]) => `<text x="${(i * cw).toFixed(1)}" y="${H - 5}">${+w.slice(5, 7) === 1 ? w.slice(0, 4) : App.month(+w.slice(5, 7))}</text>`).join('')
    const x = sel * cw, mid = Math.max(16, Math.min(width - 16, x + cw / 2)); return `<svg width="${width}" height="${H}" viewBox="0 0 ${width} ${H}" role="img" aria-label="${$t('近 {0} 週：顏色是站上 50 日線的比例，線是 SPY', n)}">${cells}<path d="${c.map((v, i) => `${i ? 'L' : 'M'}${((i + 0.5) * cw - 0.75).toFixed(1)} ${py(v).toFixed(1)}`).join('')}" class="w0"/><path d="${c.map((v, i) => `${i ? 'L' : 'M'}${((i + 0.5) * cw - 0.75).toFixed(1)} ${py(v).toFixed(1)}`).join('')}" class="w1"/>${months}${sel >= 0 ? `<rect class="sel" x="${(x - 1.5).toFixed(1)}" width="${(cw + 1.5).toFixed(1)}" y="${top - 2.5}" height="${base - top + 5}"/><text x="${mid.toFixed(1)}" y="${top - 8}" text-anchor="middle" class="selt">${md(cur.w)}</text>` : ''}</svg>`
  }
  const shell = () => {
    const x = cur, i = W.toc.weeks.findIndex((q) => q.w === x.w), a = W.toc.weeks[i - 1]?.w, b = W.toc.weeks[i + 1]?.w, S = x.S
    $('#when').innerHTML = `<button type="button" data-go="${a ?? ''}" ${a ? '' : 'disabled'} aria-label="${$t('上一週')}">‹</button><select id="pickw" aria-label="${$t('選擇哪一週')}">${[...W.toc.weeks].reverse().map((q) => `<option value="${q.w}"${q.w === x.w ? ' selected' : ''}>${ymd(q.w)}</option>`).join('')}</select><button type="button" data-go="${b ?? ''}" ${b ? '' : 'disabled'} aria-label="${$t('下一週')}">›</button>`
    $('#asof').textContent = S ? $t('{0} 至 {1}，{2} 個交易日', ymd(S.days[0]), ymd(S.asof), S.days.length) : ''
    $('#ribbon').innerHTML = ribbon($('#ribbon').clientWidth || wide)
    $('#tabs').innerHTML = TABS().map(([k, t]) => `<a href="#${x.w}/${k}"${k === x.tab ? ' aria-current="page"' : ''}>${t}</a>`).join(''); const on = $('#tabs [aria-current]'), bar = $('#tabs'); if (on) bar.scrollLeft = on.offsetLeft - bar.clientWidth / 2 + on.clientWidth / 2
  }
  const warn = (x) => {
    const m = []; if (App.lang === 'en' && x.R && x.R === x.now.report) m.push('The written commentary for this week is only available in Chinese. Numbers, tables and charts are in English.'); if (x.R?.dataNote) m.push(App.txt(x.R.dataNote)); if (x.S?.missing?.length) { const l = esc(x.S.missing.map(App.source).join($t('；'))); m.push(x.S.missing.every((q) => /沿用|改用/.test(q)) ? $t('這次掃描取不到：{0}。', l) : $t('這次掃描取不到：{0}。相關的圖會是空的。', l)) }
    if (x.e.report && !x.R) m.push($t('data/weeks/{0}.report.js 讀不到，多數是格式有錯。執行 node scripts/weekly.mjs check 會指出哪一行。', x.w))
    const last = W.toc.weeks.at(-1); if (x.w === last.w && Date.now() - Date.parse(x.w + 'T21:00:00Z') > 9 * 864e5) m.push($t('最新一週是 {0}，已經超過一週沒有更新。在 Claude Code 執行 /weekly-update 就會更新。', ymd(x.w)))
    return m.map((t) => `<p class="alert">${t}</p>`).join('')
  }
  const draw = (keep) => {
    const y = scrollY, page = $('#page'); App.live = {}; App.inner = {}; hide()
    try { page.innerHTML = cur.S ? warn(cur) + App.tabs[cur.tab](cur) : warn(cur) + `<p class="none">${$t('找不到 {0} 的數字。執行 node scripts/weekly.mjs scan --week={1} 可以補算。', ymd(cur.w), cur.w)}</p>` } catch (e) { console.error(e); page.innerHTML = `<p class="alert">${$t('這一頁畫不出來：{0}', esc(e.message))}</p>` }
    Charts.mount(page); Charts.sweep(); if (App.zoom) fill(); shell(); document.title = $t('{0}，{1}｜美股週報', TABS().find((t) => t[0] === cur.tab)[1], ymd(cur.w)); scrollTo(0, keep ? y : Math.min(y, page.offsetTop - $('#tabs').offsetHeight))
  }
  const route = async () => {
    const mine = ++turn, ws = W.toc.weeks, [a, b] = location.hash.slice(1).split('/'), i = Math.max(0, ws.some((q) => q.w === a) ? ws.findIndex((q) => q.w === a) : ws.length - 1), e = ws[i], pe = ws[i - 1], tab = App.tabs[b] ? b : 'overview'
    const [now, old, K] = await Promise.all([week(e.w), pe ? week(pe.w) : {}, (tab === 'rotation' || tab === 'market') && e.stocks ? stocks(e.w) : tab === 'overview' ? once('data/days.js') : tab === 'holdings' && e.charts ? once(charts(e.w)) : null]), same = cur && cur.w === e.w && cur.tab === tab; if (mine !== turn) return; if (cur && cur.tab !== tab) zoom(false)
    if (tab === 'leaders') { if (e.charts) once(charts(e.w)); if (e.stocks) stocks(e.w) } // ready by the time one is clicked
    card.close(); cur = { w: e.w, e, pe, tab, K, now, S: now.scan, R: report(now), PS: old.scan, PR: report(old), toc: W.toc, L: W.long, li: W.long ? W.long.w.indexOf(e.w) : -1 }; draw(same)
  }

  /** The daily chart over the whole window, and back. App.zoom is the height it gets, or 0. */
  let back = 0
  const zoom = (on) => { if (on) back = scrollY; App.zoom = on ? innerHeight : 0; document.documentElement.classList.toggle('zoom', on) }
  const fill = () => { const box = $('[data-live="day"]'), h = box && Math.round(innerHeight - box.querySelector('.hang').getBoundingClientRect().top - 12); if (box && h !== App.zoom) { App.zoom = h; box.innerHTML = App.live.day(); Charts.mount(box); Charts.sweep() } }
  addEventListener('resize', () => { if (App.zoom) fill() })

  // ---- a stock or an ETF up close, and on to the next one in the list it was opened from
  const card = $('#card'); let row = null
  /** The files a close-up needs: a leader or a holding has its chart in the week's own file, everything else in data/prices/. */
  const files = (s) => {
    const lead = cur.S.stocks.some((r) => r.s === s), own = cur.e.charts && (lead || W.toc.watch.some((r) => r.t === s)), f = charts(cur.w), none = !own || (done.has(f) && !cur.now.charts?.s[s])
    return [own && f, (none || !lead) && `data/prices/${Volume.nameOf(Volume.shelf(s))}.js`, ...(lead || !cur.e.stocks || cur.S.etfs.some((r) => r.s === s) ? [] : lists(cur.w))].filter(Boolean)
  }
  const flip = async (i) => {
    const mine = (row = { ...row, i }), s = row.list[i], late = () => files(s).some((f) => !done.has(f)), put = () => { card.innerHTML = App.card(cur, s, [i + 1, row.list.length], late()); card.append(tip); Charts.mount(card); Charts.sweep() }
    hide(); put(); card.scrollTop = 0; while (late()) { await Promise.all(files(s).map(once)); if (row !== mine || !card.open) return; put() }
    const next = row.list[i + 1]; if (next) files(next).forEach(once)
  }
  const step = (n) => { const i = row.i + n; if (!n) return card.close(); if (i < 0 || i >= row.list.length) return; flip(i); (card.querySelector(`[data-step="${n}"]:enabled`) ?? card.querySelector('[data-step="0"]')).focus({ preventScroll: true }) }
  card.addEventListener('close', () => { if (card.open) return; hide(); document.body.append(tip); card.innerHTML = ''; Charts.sweep() })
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
    else if (d.card) { const list = App.order[d.of]; card.showModal(); row = { list }; flip(list.indexOf(d.card)) }
    else if (d.step) step(+d.step)
    else if (d.span) { App.set('span', d.span); App.view.free = false; again(el) }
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
    else if (el.dataset.done) { const k = `done-${el.dataset.done}`, i = +el.dataset.i, l = App.ui(k, []); App.set(k, el.checked ? [...l, i] : l.filter((q) => q !== i)) }
    else if (el.tagName === 'SELECT' && el.dataset.ui) { App.set(el.dataset.ui, el.value); again(el) }
  })
  document.addEventListener('input', (ev) => { const el = ev.target; if (el.type !== 'search') return; App.set(el.dataset.ui, el.value); const at = el.selectionStart; again(el); const n = document.querySelector(`input[data-ui="${el.dataset.ui}"]`); n.focus(); n.setSelectionRange(at, at) })
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && App.zoom) return $('[data-zoom]').click(); if (card.open) { const n = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (n) { ev.preventDefault(); step(n) } return } if (/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName) || ev.metaKey || ev.ctrlKey || ev.altKey) return; const b = $(ev.key === 'ArrowLeft' ? '#when button:first-of-type' : ev.key === 'ArrowRight' ? '#when button:last-of-type' : '#none'); if (b && !b.disabled) { ev.preventDefault(); b.click() } })

  // ---- the daily chart: drag it to the side; zoom with the wheel or two fingers; a double click brings the chosen stretch back.
  // On the page the wheel scrolls, until the chart has been clicked. It is the page's again once the pointer leaves the chart. Ctrl and the wheel always zoom.
  const held = new Map(), chartAt = (e) => e.target.closest?.('.chart[data-view]'); let armed = null, due = 0
  const arm = (el) => { armed?.classList.remove('armed'); armed = el; armed?.classList.add('armed') }
  const shift = (el, how) => { if (!Charts.move(el, how)) return; hide(); due ||= requestAnimationFrame(() => { due = 0; if (!el.isConnected) return; Charts.redraw(el); $('[data-live="dayT"]').innerHTML = App.live.dayT(); for (const b of document.querySelectorAll('[data-span]')) b.setAttribute('aria-pressed', 'false') }) }
  Charts.wheel = (e) => {
    const el = e.currentTarget, u = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1, dy = e.deltaY * u, pinch = e.ctrlKey || e.metaKey; if (!(pinch || App.zoom || armed === el)) return; e.preventDefault()
    shift(el, Math.abs(e.deltaX) > Math.abs(e.deltaY) ? { by: -e.deltaX * u } : { zoom: Math.exp(pinch ? Math.max(-20, Math.min(20, dy)) * 0.01 : Math.max(-150, Math.min(150, dy)) * 0.0015), x: e.clientX - el.getBoundingClientRect().left })
  }
  document.addEventListener('pointerdown', (e) => { const el = chartAt(e); if (!el || e.button) return; held.set(e.pointerId, { el, x: e.clientX, y: e.clientY, x0: e.clientX }); if (e.pointerType === 'mouse') { arm(el); e.target.setPointerCapture?.(e.pointerId) } })
  document.addEventListener('pointermove', (e) => {
    const h = held.get(e.pointerId); if (!h) { if (armed && chartAt(e) !== armed) arm(null); return }
    const o = [...held.values()].find((q) => q !== h && q.el === h.el), far = (p) => Math.max(24, Math.hypot(p.x - o.x, p.y - o.y)), to = { x: e.clientX, y: e.clientY }
    if (o) { h.go = o.go = true; shift(h.el, { zoom: far(h) / far(to), by: (to.x - h.x) / 2, x: (to.x + o.x) / 2 - h.el.getBoundingClientRect().left }) } else if (h.go || Math.abs(to.x - h.x0) > 4) { h.go = true; h.el.classList.add('drag'); shift(h.el, { by: to.x - h.x }) } else return
    Object.assign(h, to)
  })
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, (e) => { held.get(e.pointerId)?.el.classList.remove('drag'); held.delete(e.pointerId) })
  document.addEventListener('dblclick', (e) => { if (!chartAt(e)) return; App.view.free = false; const box = $('[data-live="day"]'); box.innerHTML = App.live.day(); Charts.mount(box); Charts.sweep(); if (!App.zoom) arm(box.querySelector('.chart')) })

  // charts inside a closed row have no width yet
  document.addEventListener('toggle', (ev) => { if (ev.target.open) Charts.mount(ev.target) }, true)

  // ---- hover: one tooltip for charts and for anything with data-tip
  const tip = $('#tip'); let on = null
  const hide = () => { tip.hidden = true; if (on) { Charts.leave(on); on = null } }
  const show = (html, e) => { tip.innerHTML = html; tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight, x = e.clientX + 16 + w > innerWidth ? e.clientX - w - 14 : e.clientX + 16; tip.style.left = `${Math.max(6, x)}px`; tip.style.top = `${Math.max(6, Math.min(innerHeight - h - 6, e.clientY - h / 2))}px` }
  const move = (e) => {
    if (held.get(e.pointerId)?.go) return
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
