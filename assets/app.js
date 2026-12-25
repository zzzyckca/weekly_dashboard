// The shell: masthead with the 52-week ribbon, tabs, week switching, and every click and hover.
(() => {
  const { esc, num, pc, ymd, md, nil, zh } = App, W = window.WEEKLY, $ = (s, r = document) => r.querySelector(s)
  const TABS = [['overview', '總覽'], ['events', '事件'], ['market', '大市'], ['rotation', '輪動'], ['leaders', '領先股'], ['macro', '宏觀'], ['bubble', '泡沫評分'], ['holdings', '持倉'], ['plan', '下週計劃'], ['history', '歷史']]
  let cur = null

  // ---- files: plain script tags, because a page opened from disk may not fetch
  const load = (src) => new Promise((ok) => { const s = document.createElement('script'); s.src = src; s.onload = () => ok(true); s.onerror = () => ok(false); document.head.append(s) }), asked = {}
  const stocks = (w) => (asked[`${w}.stocks`] ??= Promise.all([load(`data/weeks/${w}.stocks.js`), W.company || (asked.names ??= load('data/names.js'))])).then(() => W.weeks[w]?.stocks) // only the rotation page needs them
  const week = (w) => { const e = W.toc.weeks.find((q) => q.w === w); if (!e) return Promise.resolve({}); return (asked[w] ??= Promise.all([e.scan && load(`data/weeks/${w}.scan.js`), e.report && load(`data/weeks/${w}.report.js`)])).then(() => W.weeks[w] ?? {}) }

  // ---- masthead
  const ribbon = (width) => {
    const L = W.long; if (!L) return ''
    const n = width < 640 ? 26 : 52, last = L.w.length, from = Math.max(0, last - n), ws = L.w.slice(from), p = L.v.p50.slice(from), c = L.v.spy.slice(from), H = 92, top = 20, base = 72, cw = width / ws.length, lo = Math.min(...c), hi = Math.max(...c), py = (v) => top + 7 + (1 - (v - lo) / (hi - lo)) * (base - top - 14), have = new Set(W.toc.weeks.map((q) => q.w)), sel = ws.indexOf(cur.w)
    const cells = ws.map((w, i) => `<rect class="${have.has(w) ? 'go' : 'gone'}" data-w="${w}" x="${(i * cw).toFixed(1)}" width="${(cw - 1.5).toFixed(1)}" y="${top}" height="${base - top}" style="--p:${p[i] ?? 0}"/>`).join('')
    const months = ws.map((w, i) => [w, i]).filter(([w, i]) => i && w.slice(5, 7) !== ws[i - 1].slice(5, 7)).filter(([w], i) => width > 900 || i % 2 === 0).map(([w, i]) => `<text x="${(i * cw).toFixed(1)}" y="${H - 5}">${+w.slice(5, 7) === 1 ? w.slice(0, 4) : `${+w.slice(5, 7)}月`}</text>`).join('')
    const x = sel * cw, mid = Math.max(16, Math.min(width - 16, x + cw / 2)); return `<svg width="${width}" height="${H}" viewBox="0 0 ${width} ${H}" role="img" aria-label="近 ${n} 週：顏色是站上 50 日線的比例，白線是 SPY">${cells}<path d="${c.map((v, i) => `${i ? 'L' : 'M'}${((i + 0.5) * cw - 0.75).toFixed(1)} ${py(v).toFixed(1)}`).join('')}" class="w0"/><path d="${c.map((v, i) => `${i ? 'L' : 'M'}${((i + 0.5) * cw - 0.75).toFixed(1)} ${py(v).toFixed(1)}`).join('')}" class="w1"/>${months}${sel >= 0 ? `<rect class="sel" x="${(x - 1.5).toFixed(1)}" width="${(cw + 1.5).toFixed(1)}" y="${top - 2.5}" height="${base - top + 5}"/><text x="${mid.toFixed(1)}" y="${top - 8}" text-anchor="middle" class="selt">${md(cur.w)}</text>` : ''}</svg>`
  }
  const shell = () => {
    const x = cur, i = W.toc.weeks.findIndex((q) => q.w === x.w), a = W.toc.weeks[i - 1]?.w, b = W.toc.weeks[i + 1]?.w, S = x.S
    $('#when').innerHTML = `<button type="button" data-go="${a ?? ''}" ${a ? '' : 'disabled'} aria-label="上一週">‹</button><select id="pickw" aria-label="選擇哪一週">${[...W.toc.weeks].reverse().map((q) => `<option value="${q.w}"${q.w === x.w ? ' selected' : ''}>${ymd(q.w)}</option>`).join('')}</select><button type="button" data-go="${b ?? ''}" ${b ? '' : 'disabled'} aria-label="下一週">›</button>`
    $('#asof').textContent = S ? `${ymd(S.days[0])} 至 ${ymd(S.asof)}，${S.days.length} 個交易日` : ''
    $('#ribbon').innerHTML = ribbon($('#ribbon').clientWidth)
    $('#tabs').innerHTML = TABS.map(([k, t]) => `<a href="#${x.w}/${k}"${k === x.tab ? ' aria-current="page"' : ''}>${t}</a>`).join(''); const on = $('#tabs [aria-current]'), bar = $('#tabs'); if (on) bar.scrollLeft = on.offsetLeft - bar.clientWidth / 2 + on.clientWidth / 2
  }
  const warn = (x) => {
    const m = []; if (x.R?.dataNote) m.push(App.txt(x.R.dataNote)); if (x.S?.missing?.length) m.push(`這次掃描取不到：${esc(x.S.missing.join('；'))}。相關的圖會是空的。`)
    if (x.e.report && !x.R) m.push(`data/weeks/${x.w}.report.js 讀不到，多數是格式有錯。執行 node scripts/weekly.mjs check 會指出哪一行。`)
    const last = W.toc.weeks.at(-1); if (x.w === last.w && Date.now() - Date.parse(x.w + 'T21:00:00Z') > 9 * 864e5) m.push(`最新一週是 ${ymd(x.w)}，已經超過一週沒有更新。更新方法在頁尾。`)
    return m.map((t) => `<p class="alert">${t}</p>`).join('')
  }
  const draw = (keep) => {
    const y = scrollY, page = $('#page'); App.live = {}; App.inner = {}; hide()
    try { page.innerHTML = cur.S ? warn(cur) + App.tabs[cur.tab](cur) : warn(cur) + `<p class="none">找不到 ${ymd(cur.w)} 的數字。執行 node scripts/weekly.mjs scan --week=${cur.w} 可以補算。</p>` } catch (e) { console.error(e); page.innerHTML = `<p class="alert">這一頁畫不出來：${esc(e.message)}</p>` }
    Charts.mount(page); Charts.sweep(); shell(); document.title = `${TABS.find((t) => t[0] === cur.tab)[1]}，${ymd(cur.w)}｜美股週報`; scrollTo(0, keep ? y : Math.min(y, page.offsetTop - $('#tabs').offsetHeight))
  }
  const route = async () => {
    const ws = W.toc.weeks, [a, b] = location.hash.slice(1).split('/'), i = Math.max(0, ws.some((q) => q.w === a) ? ws.findIndex((q) => q.w === a) : ws.length - 1), e = ws[i], pe = ws[i - 1], tab = App.tabs[b] ? b : 'overview'
    const [now, old, K] = await Promise.all([week(e.w), pe ? week(pe.w) : {}, tab === 'rotation' && e.stocks ? stocks(e.w) : null]), same = cur && cur.w === e.w && cur.tab === tab
    cur = { w: e.w, e, pe, tab, K, S: now.scan, R: now.report, PS: old.scan, PR: old.report, toc: W.toc, L: W.long, li: W.long ? W.long.w.indexOf(e.w) : -1 }; draw(same)
  }

  // ---- clicks
  const again = (el) => { const id = el.dataset.liveOf, box = id && document.querySelector(`[data-live="${id}"]`); if (box) { box.innerHTML = App.live[id](); Charts.mount(box); Charts.sweep() } else draw(true) }
  document.addEventListener('click', async (ev) => {
    const el = ev.target.closest('button,a,rect.go') ?? (getSelection().isCollapsed ? ev.target.closest('tr.has')?.querySelector('.op') : null); if (!el || el.tagName === 'A') return; const d = el.dataset
    if (d.go) location.hash = `${d.go}/${cur.tab}`
    else if (d.w) location.hash = `${d.w}/${cur.tab}`
    else if (d.ui) { App.set(d.ui, d.v); again(el) }
    else if (d.sort) { App.set(`sort-${d.sort}`, [+d.i, +d.dir]); again(el) }
    else if (d.open) { App.toggle(el); hide() }
    else if (d.rest !== undefined) { el.closest('.in').classList.add('full'); hide() }
    else if (d.more) { App.set(`more-${d.more}`, +d.n); again(el) }
    else if (d.pick) { const p = App.ui('rpick', []); App.set('rpick', p.includes(d.pick) ? p.filter((s) => s !== d.pick) : [...p, d.pick]); draw(true) }
    else if (d.all) { const l = [...document.querySelectorAll(d.all)], open = l.some((q) => !q.open); l.forEach((q) => { q.open = open }); el.textContent = open ? '全部收起' : '全部展開' }
    else if (d.copy !== undefined) { const say = (t) => { const was = el.textContent; el.textContent = t; setTimeout(() => { el.textContent = was }, 1600) }; try { await navigator.clipboard.writeText(d.copy); say('已複製') } catch { const t = document.createElement('textarea'); t.value = d.copy; document.body.append(t); t.select(); say(document.execCommand('copy') ? '已複製' : '複製不到'); t.remove() } }
    else if (el.id === 'theme') { const now = matchMedia('(prefers-color-scheme: dark)').matches, t = (document.documentElement.dataset.theme || (now ? 'dark' : 'light')) === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; App.set('theme', t) }
  })
  document.addEventListener('change', (ev) => {
    const el = ev.target; if (el.id === 'pickw') location.hash = `${el.value}/${cur.tab}`
    else if (el.dataset.done) { const k = `done-${el.dataset.done}`, i = +el.dataset.i, l = App.ui(k, []); App.set(k, el.checked ? [...l, i] : l.filter((q) => q !== i)) }
    else if (el.tagName === 'SELECT' && el.dataset.ui) { App.set(el.dataset.ui, el.value); again(el) }
  })
  document.addEventListener('input', (ev) => { const el = ev.target; if (el.type !== 'search') return; App.set(el.dataset.ui, el.value); const at = el.selectionStart; again(el); const n = document.querySelector(`input[data-ui="${el.dataset.ui}"]`); n.focus(); n.setSelectionRange(at, at) })
  document.addEventListener('keydown', (ev) => { if (/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName) || ev.metaKey || ev.ctrlKey || ev.altKey) return; const b = $(ev.key === 'ArrowLeft' ? '#when button:first-of-type' : ev.key === 'ArrowRight' ? '#when button:last-of-type' : '#none'); if (b && !b.disabled) { ev.preventDefault(); b.click() } })
  // charts inside a closed row have no width yet
  document.addEventListener('toggle', (ev) => { if (ev.target.open) Charts.mount(ev.target) }, true)

  // ---- hover: one tooltip for charts and for anything with data-tip
  const tip = $('#tip'); let on = null
  const hide = () => { tip.hidden = true; if (on) { Charts.leave(on); on = null } }
  const show = (html, e) => { tip.innerHTML = html; tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight, x = e.clientX + 16 + w > innerWidth ? e.clientX - w - 14 : e.clientX + 16; tip.style.left = `${Math.max(6, x)}px`; tip.style.top = `${Math.max(6, Math.min(innerHeight - h - 6, e.clientY - h / 2))}px` }
  const move = (e) => {
    const c = e.target.closest?.('.chart'), t = e.target.closest?.('[data-tip]'), w = e.target.closest?.('#ribbon rect[data-w]'); if (on && on !== c) Charts.leave(on); on = c
    if (c) { const h = Charts.hover(c, e); return h ? show(h, e) : void (tip.hidden = true) }
    if (w) { const i = W.long.w.indexOf(w.dataset.w), q = W.toc.weeks.find((k) => k.w === w.dataset.w), s = W.long.v; return show(`<h6>${ymd(w.dataset.w)}</h6>${Charts.row('', 'SPY', `${num(s.spy[i])} ${App.chg(100 * (s.spy[i] / s.spy[i - 1] - 1))}`)}${Charts.row('', '站上 50 日線', `${num(s.p50[i], 0)}%`)}${q ? `<p>${App.txt(q.head || q.note || '')}</p>` : ''}`, e) }
    if (t) return show(t.dataset.tip.split('\n').map((l) => `<p>${esc(l)}</p>`).join(''), e)
    tip.hidden = true
  }
  document.addEventListener('pointermove', move); document.addEventListener('pointerdown', move); document.addEventListener('scroll', hide, { passive: true }); document.documentElement.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hide() }) // a tapped tooltip stays until the next tap or scroll

  // ---- start
  if (!W.toc?.weeks?.length) { $('#page').innerHTML = '<p class="alert">讀不到 data/index.js。確認整個資料夾都下載了，再執行 node scripts/weekly.mjs scan。</p>'; return }
  addEventListener('hashchange', route); let wide = 0; new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (cur && w !== wide) { wide = w; $('#ribbon').innerHTML = ribbon(w) } }).observe($('#ribbon')); route()
})()
