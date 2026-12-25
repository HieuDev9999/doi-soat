/* app.js: giao diện của Đối soát. Phần tính nằm ở core.js, hình sợi chỉ ở thread.js. */
(function () {
  'use strict';
  const C = window.DoiSoatCore, M = window.Motion, X = window.XlsxLite, TH = window.Thread, SAMPLE = window.DoiSoatSample;
  const $ = (id) => document.getElementById(id), NS = 'http://www.w3.org/2000/svg', vnd = C.vnd, num = (n) => n.toLocaleString('vi-VN');
  // Dựng phần tử; chữ luôn đi qua text node nên dữ liệu người dùng không bao giờ thành HTML.
  function el(tag, props, ...kids) { const e = document.createElement(tag); for (const k in props || {}) { const v = props[k]; if (v == null || v === false) continue; if (k === 'on') for (const n in v) e.addEventListener(n, v[n]); else if (k === 'data') Object.assign(e.dataset, v); else if (k === 'class') e.className = v; else if (k === 'spellcheck') e.setAttribute(k, v); else if (k in e && k !== 'list' && k !== 'style') e[k] = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter((x) => x != null && x !== false)); return e; }
  const sv = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const icon = (n) => { const s = sv('svg', { class: 'ic', 'aria-hidden': 'true' }); s.append(sv('use', { href: '#i-' + n })); return s; };
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('doi-soat:' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('doi-soat:' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem('doi-soat:' + k); return true; } catch (e) { return false; } } };

  const S = { tx: [], orders: [], names: { tx: '', orders: '' }, res: null, sample: true, filter: 'all', q: '', template: C.TEMPLATE, dirty: false };
  let past = [], sel = { g: null, t: [], o: [] }, sum = null, lay = null, busy = 0, limit = 40, texts = new Map(), hot = null, runs = 0;
  const data = () => ({ tx: S.tx, orders: S.orders, T: S.T, O: S.O });
  function setData(tx, orders, names, sample) { runs++; busy = 0; S.tx = tx; S.orders = orders; S.T = new Map(tx.map((t) => [t.id, t])); S.O = new Map(orders.map((o) => [o.id, o])); S.names = names; S.sample = sample; S.res = null; S.filter = 'all'; S.q = ''; $('q').value = ''; past = []; texts = new Map(); sel = { g: null, t: [], o: [] }; S.dirty = false; }
  const phone = () => window.innerWidth < 900, group = (id) => S.res && S.res.groups.find((g) => g.id === id), txt = (x) => { let s = texts.get(x.id); if (s === undefined) texts.set(x.id, (s = C.searchText(x))); return s; };

  /* ---------- Con số trên trục ---------- */
  function figures(animate) {
    sum = S.res ? C.summary(data(), S.res) : null; const inSum = S.tx.reduce((a, t) => a + t.in, 0), orSum = S.orders.reduce((a, o) => a + o.amount, 0), has = !!sum;
    document.body.classList.toggle('no-res', !has); document.body.classList.toggle('has-run', has);
    $('f-tx').textContent = vnd(inSum); $('f-or').textContent = vnd(orSum); $('b-run').hidden = $('runnote').hidden = has; $('miss').hidden = !has; $('runbar').hidden = has; $('b-remind').disabled = $('b-export').disabled = !has;
    const eq = (e, parts) => { e.textContent = ''; parts.forEach(([a, b], i) => e.append(el('span', {}, i ? el('i', {}, ' + ') : '', a + ' ', el('b', {}, num(b))))); };
    if (!has) { const nIn = S.tx.filter((t) => t.in > 0).length; $('e-tx').textContent = `${num(nIn)} khoản tiền vào, bỏ qua ${num(S.tx.length - nIn)} khoản tiền ra`; $('e-or').textContent = `${num(S.orders.length)} đơn`; $('f-miss').dataset.v = orSum; return; }
    eq($('e-tx'), [['Đã khớp', sum.S.sure.t], ['cần xem', sum.S.check.t], ['chưa rõ', sum.unknownSum]]); eq($('e-or'), [['Đã khớp', sum.S.sure.o], ['cần xem', sum.S.check.o], ['chưa có', sum.unpaidSum]]);
    const wait = sum.S.check.o; $('m-wait').textContent = sum.missing === 0 ? 'Mọi đơn đều đủ tiền' : wait ? `trong đó ${vnd(wait)} chờ bạn xem lại` : 'theo sao kê này';
    if (animate) M.count($('f-miss'), sum.missing, vnd, animate === true ? 600 : animate); else { $('f-miss').dataset.v = sum.missing; $('f-miss').textContent = vnd(sum.missing); }
  }
  function tabs() {
    const box = $('tabs'), one = (id, name, n, money, cls) => el('button', { class: 'tab ' + (cls || ''), type: 'button', 'aria-pressed': String(filter() === id), data: { f: id }, on: { click: () => setFilter(id) } }, el('b', {}, el('span', { class: 'nm' }, name), el('span', { class: 'n' }, num(n), cls === 'check' && n ? el('i', { class: 'dot' }) : null)), el('small', {}, money == null ? '' : vnd(money)));
    const note = (s) => { const e = box.querySelector('small'); e.textContent = s; e.className = 'say'; };
    const was = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.f : null; box.textContent = ''; box.classList.toggle('two', !S.res);
    if (!S.res) { if (phone()) box.append(one('tx', 'Sao kê', S.tx.length, S.tx.reduce((a, t) => a + t.in, 0)), one('or', 'Đơn hàng', S.orders.length, S.orders.reduce((a, o) => a + o.amount, 0))); else box.append(one('all', S.sample ? 'Hai bảng mẫu, chưa ghép' : 'Hai bảng, chưa ghép', S.tx.length + S.orders.length, S.orders.reduce((a, o) => a + o.amount, 0))); if (!phone()) note('bên trái sao kê, bên phải đơn hàng'); }
    else { if (!phone()) box.append(one('all', 'Tất cả', sum.sure.length + sum.check.length + sum.unpaid.length + sum.unknown.length, sum.total)); if (!phone()) note('mọi khoản và mọi đơn'); box.append(one('sure', 'Đã khớp', sum.sure.length, sum.S.sure.t), one('check', 'Cần xem lại', sum.check.length, sum.S.check.t, 'check'), one('unpaid', 'Đơn chưa có tiền', sum.unpaid.length, sum.unpaidSum), one('unknown', 'Tiền chưa rõ của ai', sum.unknown.length, sum.unknownSum)); }
    if (was) { const b = [...box.children].find((x) => x.dataset.f === was); if (b) b.focus({ preventScroll: true }); }
  }
  function filter() { if (!S.res) return phone() ? (S.filter === 'or' ? 'or' : 'tx') : 'all'; if (['all', 'sure', 'check', 'unpaid', 'unknown'].includes(S.filter)) return phone() && S.filter === 'all' ? 'sure' : S.filter; return phone() ? 'sure' : 'all'; }
  function setFilter(f) { S.filter = f; limit = 40; tabs(); toLoom(); render(); if (phone()) M.stagger(document.querySelectorAll('#tickets .pair'), [{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 320, each: 28 }); }
  function toLoom() { const b = $('bar'), y = $('loom').hidden ? $('tickets') : $('loom'), r = y.getBoundingClientRect(), top = b.getBoundingClientRect().height; if (r.top < top) window.scrollTo(0, window.scrollY + r.top - top); }

  /* ---------- Bố cục khung: mọi vị trí tính từ dữ liệu, không đo trang, nên hàng nghìn dòng vẫn nhẹ ---------- */
  const R = 64, EYE = 22.5, GAP = () => { const w = window.innerWidth; return w >= 1600 ? 340 : w >= 1280 ? 300 : w >= 1080 ? 250 : 206; };
  function layout() {
    const rows = [], ties = [], map = new Map(), q = C.fold(S.q.trim()), hit = (x) => !q || txt(x).includes(q); let y = 0;
    const row = (key, type, item, yy, gid, extra) => { rows.push(Object.assign({ key, type, item, y: yy, h: R, gid }, extra)); map.set(key, yy); return key; }, loose = (key, side, yy) => ties.push({ key: 's:' + key, kind: 'loose', side, L: [key], y: yy, h: R, seed: +key.slice(1) + (side === 'order' ? 500 : 0) });
    const sec = (key, a, b, c) => { rows.push({ key: 'h:' + key, type: 'sec', y, h: 48, parts: [a, b, c] }); map.set('h:' + key, y); y += 48; };
    if (!S.res) { const a = S.tx.filter(hit), b = S.orders.filter(hit); a.forEach((t, i) => { row(t.id, t.in ? 't' : 'out', t, i * R); if (t.in) loose(t.id, 'bank', i * R); }); b.forEach((o, i) => { row(o.id, 'o', o, i * R); loose(o.id, 'order', i * R); }); return { rows, ties, map, height: Math.max(a.length, b.length) * R }; }
    const f = filter(), all = f === 'all', D = (g) => S.T.get(g.t[0]).d || 0, gh = (g) => g.t.some((i) => hit(S.T.get(i))) || g.o.some((i) => hit(S.O.get(i))) || g.cands.some((c) => hit(S.O.get(c.o))), sorted = (l) => l.filter(gh).sort((a, b) => D(a) - D(b) || +a.id.slice(1) - +b.id.slice(1));
    const put = (g) => {
      const n = Math.max(g.t.length, g.o.length, g.cands.length + (g.more ? 1 : 0)), h = Math.max(n * R, g.level === 'check' ? (GAP() < 250 ? 130 : 116) : R), Rk = [];
      const fit = (i, k) => ({ h: i === k - 1 ? h - i * R : R, mid: i < k - 1 }), rn = g.cands.length + (g.more ? 1 : 0), L = g.t.map((id, i) => row(id, 't', S.T.get(id), y + i * R, g.id, fit(i, g.t.length))); g.o.forEach((id, i) => Rk.push(row(id, 'o', S.O.get(id), y + i * R, g.id, fit(i, g.o.length)))); if (!g.o.length) { g.cands.forEach((c, i) => Rk.push(row(`c:${g.id}:${c.o}`, 'cand', S.O.get(c.o), y + i * R, g.id, Object.assign(fit(i, rn), { why: c.why })))); if (g.more) row('m:' + g.id, 'over', g, y + g.cands.length * R, g.id, fit(rn - 1, rn)); }
      ties.push({ key: 's:' + g.id, kind: g.level, gid: g.id, L, R: Rk, y, h, many: !g.o.length }); rows.push({ key: 'i:' + g.id, type: 'info', g, y, h, gid: g.id, at: g.level === 'sure' ? y + EYE + (g.t.length - 1 + g.o.length - 1) * R / 4 + 12 : y + 46 }); map.set('i:' + g.id, y); y += h;
    };
    if (all || f === 'sure') { const l = sorted(sum.sure); if (all && l.length) sec('sure', '', ['Đã khớp', l.length], ''); l.forEach(put); }
    if (all || f === 'check') { const l = sorted(sum.check); if (all && l.length) sec('check', '', ['Cần xem lại', l.length], ''); l.forEach(put); }
    if (all || f === 'unpaid' || f === 'unknown') {
      const a = sum.unknown.filter(hit), b = sum.unpaid.filter(hit); if (a.length || b.length) sec('rest', a.length ? ['Tiền chưa rõ của ai', a.length] : '', '', b.length ? ['Đơn chưa có tiền', b.length] : '');
      a.forEach((t, i) => { row(t.id, 't', t, y + i * R); loose(t.id, 'bank', y + i * R); }); b.forEach((o, i) => { row(o.id, 'o', o, y + i * R); loose(o.id, 'order', y + i * R); }); y += Math.max(a.length, b.length) * R;
    }
    if (all) { const a = sum.out.filter(hit); if (a.length) { sec('out', ['Tiền ra, không dùng để đối soát', a.length], '', ''); a.forEach((t, i) => row(t.id, 'out', t, y + i * R)); y += a.length * R; } }
    return { rows, ties, map, height: y };
  }

  /* ---------- Dựng một dòng ---------- */
  function marked(t, gid, target) { const g = gid && group(gid), l = (g && g.marks && g.marks[t.id]) || [], out = []; let p = 0; for (const [a, b] of l) { if (a < p) continue; out.push(t.text.slice(p, a), el('mark', {}, t.text.slice(a, b))); p = b; } out.push(t.text.slice(p) || (p ? '' : '(không có nội dung)')); target.append(...out); return target; }
  const day = (d) => (d == null ? 'không ngày' : C.showDate(d).slice(0, 5));
  function makeRow(r) {
    const x = r.item;
    if (r.type === 'sec') return el('div', { class: 'secs' }, r.parts.map((p) => el('span', {}, p ? [p[0], el('em', {}, num(p[1]))] : '')));
    if (r.type === 'info') { const g = r.g, box = el('div', { class: 'info ' + g.level + (g.o.length ? '' : ' many') }, el('p', {}, g.short)); if (g.level === 'check') box.append(el('div', { class: 'two' }, g.o.length ? el('button', { class: 'btn main small', type: 'button', data: { act: 'yes', g: g.id }, 'aria-label': 'Đúng, nhận cặp này' }, 'Đúng') : null, el('button', { class: 'btn line small', type: 'button', data: { act: 'no', g: g.id } }, g.o.length ? 'Không phải' : 'Không đơn nào'))); return box; }
    if (r.type === 'over') return el('div', { class: 'row order over' }, `và ${num(x.more)} đơn khác giống vậy. Bấm dòng bên trái rồi chọn “Nối với đơn khác”.`);
    const bank = r.type === 't' || r.type === 'out', cls = `row ${bank ? 'bank' : 'order'} ${r.type === 'cand' ? 'cand' : r.type === 'out' ? 'out' : ''}`, tap = r.type !== 'out';
    const e = el('div', { class: cls, role: tap ? 'button' : null, tabindex: tap ? '0' : null });
    if (bank) { const money = x.in || -x.out; e.append(el('span', { class: 'when' }, day(x.d), el('i', {}, x.time)), marked(x, r.gid, el('span', { class: 'txt' })), el('span', { class: 'amt' }, num(money))); e.setAttribute('aria-label', `Khoản ${vnd(money)}, ngày ${C.showDate(x.d)}, ${x.text}`); }
    else { e.append(el('span', { class: 'amt' }, num(x.amount)), el('span', { class: 'who' }, el('b', {}, x.code || 'không mã', r.type === 'cand' ? el('i', {}, ' ' + x.name) : null), el('span', {}, r.type === 'cand' ? r.why : [x.name || (x.phone ? '' : 'không có tên'), x.phone ? el('i', { class: x.name ? 'ph' : '' }, (x.name ? ' · ' : '') + x.phone) : null]))); e.append(r.type === 'cand' ? el('button', { class: 'btn line small', type: 'button', data: { act: 'cand', g: r.gid, o: x.id }, 'aria-label': `Chọn đơn ${x.code || x.name}` }, 'Chọn') : el('span', { class: 'when' }, day(x.d))); e.setAttribute('aria-label', `Đơn ${x.code}, ${x.name}, ${vnd(x.amount)}${r.why ? ', ' + r.why : ''}`); if (r.type === 'cand') { e.removeAttribute('role'); e.removeAttribute('tabindex'); } }
    return e;
  }

  /* ---------- Vẽ phần đang nhìn thấy ---------- */
  const rowBox = $('rows'), svg = $('threads'), nodes = new Map(), ties = new Map(); let fadeNew = false, anim = null;
  const sig = (r) => (r.type === 'info' ? r.g.level + r.g.short + r.g.o.length : r.type === 'sec' ? JSON.stringify(r.parts) : r.type === 'over' ? r.item.more : (r.gid || '') + r.type);
  const view = () => { const top = -$('loom').getBoundingClientRect().top; return [Math.max(0, top - 260), top + window.innerHeight + 260]; };
  function place(list) {
    const keep = new Set(); let prev = null;
    for (const r of list) { keep.add(r.key); let n = nodes.get(r.key); const s = sig(r); if (n && n.sig !== s) { n.e.remove(); n = null; } if (!n) { n = { e: makeRow(r), sig: s }; n.e.dataset.k = r.key; if (r.gid) n.e.dataset.g = r.gid; nodes.set(r.key, n); if (fadeNew && (r.type === 'info' || r.type === 'cand' || r.type === 'sec' || r.type === 'over')) M.run(n.e, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); } n.e.style.top = (r.at || r.y) + 'px'; if (r.type !== 'info' && r.type !== 'sec') { n.e.style.height = r.h + 'px'; n.e.classList.toggle('cont', !!r.mid); n.e.classList.toggle('tall', r.h > 100); } if (n.e.style.transform) n.e.style.transform = '';
      if (prev ? prev.nextSibling !== n.e : rowBox.firstChild !== n.e) { if (!n.e.contains(document.activeElement) || !n.e.parentNode) rowBox.insertBefore(n.e, prev ? prev.nextSibling : rowBox.firstChild); } prev = n.e; }
    for (const [k, n] of nodes) if (!keep.has(k)) { n.e.remove(); nodes.delete(k); }
  }
  function tieNode(t) {
    let n = ties.get(t.key); const kind = t.kind + (t.side || ''); if (n && n.kind === kind) return n; if (n) n.g.remove(); const g = sv('g', { class: 'th ' + t.kind }), P = {}; if (t.gid) g.dataset.g = t.gid; const add = (k, cls) => { P[k] = sv('path', { class: cls }); g.append(P[k]); };
    if (t.kind === 'loose') { add('d', t.side); add('f', t.side + ' fray'); add('e' + t.side, t.side + ' eye'); } else { add('bank', 'bank'); add('order', 'order'); if (t.kind === 'sure') { add('core', 'core'); add('a', 'tb'); add('b', 'to'); add('over', 'tv'); } else { P.bead = sv('circle', { class: 'bead', r: 6 }); g.append(P.bead); } add('ebank', 'bank eye'); add('eorder', 'order eye'); add('hit', 'hit'); }
    svg.append(g); n = { g, P, kind }; ties.set(t.key, n); return n;
  }
  const set = (p, d) => { if (p._d !== d) { p._d = d; p.setAttribute('d', d); } }, dash = (p, v, n) => { if (v >= 1) { if (p._p) { p.removeAttribute('pathLength'); p.style.strokeDasharray = ''; p._p = 0; } } else { p.setAttribute('pathLength', 100); p.style.strokeDasharray = `${(100 * Math.max(0.001, v)) / (n || 1)} 200`; p._p = 1; } };
  const ring = (x, ys) => ys.map((y) => `M${x - 4.5} ${y.toFixed(1)}a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0z`).join('');
  // p: sợi đã phóng tới đâu, tw: độ xoắn.
  function drawTie(t, yOf, p, tw) {
    const W = GAP(), n = tieNode(t), P = n.P, L = t.L.map((k) => yOf(k) + EYE);
    if (t.kind === 'loose') { const l = TH.loose(W, L[0], t.side === 'order', t.seed); set(P.d, l.d); set(P.f, l.fray); set(P['e' + t.side], ring(t.side === 'order' ? W : 0, L)); return; }
    const Rr = t.R.map((k) => yOf(k) + EYE); set(P.ebank, ring(0, L)); set(P.eorder, ring(W, Rr));
    if (t.kind === 'sure') { const c = TH.cord(W, L, Rr, tw); set(P.bank, c.bank); set(P.order, c.order); set(P.core, c.core); set(P.a, c.a); set(P.b, c.b); set(P.over, c.over); dash(P.bank, p, L.length); dash(P.order, p, Rr.length); set(P.hit, c.bank + c.order + c.core); }
    else { const s = TH.slack(W, L, Rr, t.many); set(P.bank, s.left); set(P.order, s.right); P.bead.setAttribute('cx', s.x); P.bead.setAttribute('cy', s.y); P.bead.style.opacity = p >= 1 ? '' : '0'; P.bank.style.opacity = P.order.style.opacity = p >= 1 ? '' : String(p); set(P.hit, s.left + s.right); }
  }
  function frame(a, b) { const W = GAP(), top = Math.floor(a), h = Math.ceil(b - a); document.documentElement.style.setProperty('--gap', W + 'px'); svg.setAttribute('viewBox', `0 ${top} ${W} ${h}`); svg.setAttribute('width', W); svg.setAttribute('height', h); svg.style.top = top + 'px'; }
  const prune = (keep) => { for (const [k, n] of ties) if (!keep.has(k)) { n.g.remove(); ties.delete(k); } };
  function paint() {
    const [a, b] = view(), bot = Math.min(b, Math.max(lay.height, 1)), inV = (r) => r.y + r.h > a && r.y < b; $('loom').style.height = lay.height + 'px'; frame(a, Math.max(bot, a + 10)); place(lay.rows.filter(inV));
    const yOf = (k) => lay.map.get(k), keep = new Set(); for (const t of lay.ties) if (inV(t)) { keep.add(t.key); drawTie(t, yOf, 1, 1); }
    const pt = sel.t.filter((k) => lay.map.has(k)), po = sel.o.filter((k) => lay.map.has(k)); if (pt.length && po.length && !sel.g) { const t = { key: 's:pv', kind: 'check', L: pt, R: po }; keep.add('s:pv'); drawTie(t, yOf, 1, 1); } prune(keep); lights();
  }
  function lights() { const on = hot || sel.g; nodes.forEach((n, k) => { n.e.classList.toggle('on', !!on && n.e.dataset.g === on); const p = sel.t.includes(k) || sel.o.includes(k); n.e.classList.toggle('pick', p); if (n.e.getAttribute('role') === 'button') n.e.setAttribute('aria-pressed', String(p)); }); ties.forEach((n, k) => { n.g.classList.toggle('on', !!on && n.g.dataset.g === on); const id = k.slice(2); n.g.classList.toggle('pick', sel.t.includes(id) || sel.o.includes(id)); }); }

  function render() {
    if (anim) anim.stop(); const ph = phone(); $('loom').hidden = ph; $('tickets').hidden = !ph; lay = layout(); const n = $('none'), empty = ph ? false : !lay.rows.length; n.hidden = !empty; if (empty) n.textContent = emptyText();
    if (ph) drawTickets(); else paint();
  }
  const emptyText = () => (S.q ? `Không có dòng nào chứa “${S.q}”. Thử gõ mã đơn, tên không dấu hoặc số tiền.` : { sure: 'Chưa có cặp nào được ghép.', check: 'Không còn chỗ nào cần xem lại.', unpaid: 'Mọi đơn đều đã có khoản tiền tương ứng.', unknown: 'Mọi khoản tiền vào đều đã rõ của đơn nào.' }[filter()] || 'Chưa có dữ liệu.');

  /* ---------- Chuyển cảnh: chỉ phóng qua khoảng giữa, rồi hai bên trượt cho cặp nằm ngang nhau ---------- */
  const soft = (t) => 1 - Math.pow(1 - t, 4), clamp = (v) => Math.min(1, Math.max(0, v));
  function move(from, opts) {
    const o = Object.assign({ shoot: 0, dur: 460, fresh: null }, opts); if (anim) anim.stop(); lay = layout(); $('none').hidden = !!lay.rows.length; if (!lay.rows.length) $('none').textContent = emptyText();
    if (M.reduced || phone()) { render(); return; }
    const [a, b] = view(), H = b - a, inV = (y) => y > a - R && y < b, near = (y) => Math.min(b + R * 2, Math.max(a - R * 2, y)), old = (k) => (from.cur && from.cur.has(k) ? from.cur.get(k) : from.map.get(k)), list = [], cur = new Map(), span = new Map();
    for (const r of lay.rows) { if (o.shoot && !o.fresh && r.type !== 't' && r.type !== 'o' && r.type !== 'out') continue; const y0 = old(r.key), y1 = r.y; if (y0 == null ? !inV(y1) : !inV(y0) && !inV(y1)) continue; list.push(r); span.set(r.key, [near(y0 == null ? y1 : y0), near(y1)]); }
    const live = lay.ties.filter((t) => t.L.some((k) => span.has(k)) || (t.R || []).some((k) => span.has(k))); live.forEach((t) => t.L.concat(t.R || []).forEach((k) => { if (!span.has(k)) { const y1 = lay.map.get(k), y0 = old(k); span.set(k, [near(y0 == null ? y1 : y0), near(y1)]); } }));
    $('loom').classList.add('moving'); $('loom').style.height = Math.max(lay.height, from.height || 0) + 'px'; frame(a, b); fadeNew = true; place(list); prune(new Set(live.map((t) => t.key)));
    const rank = new Map(); live.filter((t) => t.kind !== 'loose').sort((x, y) => span.get(x.L[0])[0] - span.get(y.L[0])[0]).forEach((t, i) => rank.set(t.key, i)); const each = Math.min(26, 420 / Math.max(1, rank.size)), hold = o.shoot ? o.shoot * 0.72 + Math.min(420, rank.size * each) * 0.6 : 0, end = hold + o.dur + 180, t0 = performance.now(); let raf = 0;
    const yOf = (k) => cur.get(k), step = (now) => {
      const t = now - t0; for (const [k, [y0, y1]] of span) { const w = Math.min(120, Math.max(0, (y1 - a) / H) * 120), e = soft(clamp((t - hold - w) / o.dur)); cur.set(k, y0 + (y1 - y0) * e); const n = nodes.get(k); if (n) n.e.style.transform = `translate3d(0,${(cur.get(k) - lay.map.get(k)).toFixed(1)}px,0)`; }
      for (const x of live) { const isNew = o.shoot && x.kind !== 'loose' && (!o.fresh || o.fresh.has(x.gid)), p = isNew ? soft(clamp((t - rank.get(x.key) * each) / o.shoot)) : 1, tw = isNew ? clamp((t - hold - 60) / (o.dur * 0.8)) : 1; drawTie(x, yOf, p, tw); }
      lights(); if (t < end) raf = requestAnimationFrame(step); else anim.stop(true);
    };
    anim = { cur, stop(ok) { cancelAnimationFrame(raf); anim = null; $('loom').classList.remove('moving'); nodes.forEach((n) => { n.e.style.transform = ''; }); if (ok) { fadeNew = true; paint(); } fadeNew = false; }, at: window.scrollY }; step(t0);
  }
  const snap = () => ({ map: lay ? lay.map : new Map(), height: lay ? lay.height : 0, cur: anim ? new Map(anim.cur) : null });

  /* ---------- Điện thoại: hai tấm vé nối bằng chỉ ---------- */
  function tieSvg(kind, h) { const s = sv('svg', { viewBox: `0 0 64 ${h}`, width: 64, height: h, 'aria-hidden': 'true' }), g = sv('g', { class: 'th ' + kind.split(' ')[0], transform: 'translate(30 0) rotate(90)' }), add = (c, d) => g.append(sv('path', { class: c, d })); if (kind === 'sure') { const c = TH.cord(h, [0], [0], 1); add('bank', c.bank); add('order', c.order); add('core', c.core); add('tb', c.a); add('to', c.b); add('tv', c.over); } else if (kind === 'check') { const c = TH.slack(h, [0], [0]); add('bank', c.left); add('order', c.right); g.append(sv('circle', { class: 'bead', cx: c.x, cy: c.y, r: 6 })); } else { const side = kind.split(' ')[1], l = TH.loose(64, 0, false, 3, 17); add(side, l.d); add(side + ' fray', l.fray); } s.append(g); return s; }
  function ticket(type, x, gid) { const pick = sel.t.includes(x.id) || sel.o.includes(x.id), e = el('button', { type: 'button', class: `tk ${type === 'o' ? 'order' : 'bank'} ${type === 'out' ? 'out' : ''} ${pick ? 'pick' : ''}`, 'aria-pressed': type === 'out' ? null : String(pick), disabled: type === 'out', data: Object.assign({ k: x.id }, gid ? { g: gid } : {}) }); if (type === 'o') e.append(el('span', { class: 'who' }, el('b', {}, x.code || 'không mã'), ' ', x.name), el('span', { class: 'amt' }, num(x.amount)), el('small', {}, [x.d != null ? 'đặt ' + C.showDate(x.d) : '', x.phone].filter(Boolean).join(' · '))); else e.append(marked(x, gid, el('span', { class: 'txt' })), el('span', { class: 'amt' }, num(x.in || -x.out)), el('small', {}, [C.showDate(x.d), x.time].filter(Boolean).join(' '))); return e; }
  function drawTickets() {
    const box = $('tickets'), f = filter(), q = C.fold(S.q.trim()), hit = (x) => !q || txt(x).includes(q); box.textContent = ''; let l, make;
    const lone = (type) => (x) => el('div', { class: 'pair lone', data: { flip: x.id } }, ticket(type(x), x), S.res && type(x) !== 'out' ? el('div', { class: 'tail' }, tieSvg('loose ' + (type(x) === 'o' ? 'order' : 'bank'), 34)) : null);
    if (f === 'tx') { l = S.tx.filter(hit); make = lone((x) => (x.in ? 't' : 'out')); } else if (f === 'or') { l = S.orders.filter(hit); make = lone(() => 'o'); } else if (f === 'unpaid') { l = sum.unpaid.filter(hit); make = lone(() => 'o'); } else if (f === 'unknown') { l = sum.unknown.filter(hit); make = lone(() => 't'); }
    else { l = sum[f].filter((g) => g.t.some((i) => hit(S.T.get(i))) || g.o.some((i) => hit(S.O.get(i))) || g.cands.some((c) => hit(S.O.get(c.o)))); make = (g) => { const p = el('div', { class: 'pair', data: { flip: g.id } }, g.t.map((i) => ticket('t', S.T.get(i), g.id)), el('div', { class: 'tie ' + g.level }, tieSvg(g.level, 62), el('p', {}, g.short)), g.o.map((i) => ticket('o', S.O.get(i), g.id))); g.cands.forEach((c) => { const o = S.O.get(c.o); p.append(el('div', { class: 'cd' }, el('span', {}, el('b', {}, o.code || 'không mã'), ' ' + o.name, el('small', {}, c.why)), el('button', { class: 'btn line small', type: 'button', data: { act: 'cand', g: g.id, o: o.id } }, 'Chọn'))); }); if (g.level === 'check') p.append(el('div', { class: 'acts' }, g.o.length ? el('button', { class: 'btn main', type: 'button', data: { act: 'yes', g: g.id } }, 'Đúng, nhận') : null, el('button', { class: 'btn line', type: 'button', data: { act: 'no', g: g.id } }, g.o.length ? 'Không phải' : 'Không đơn nào'))); return p; }; }
    l.slice(0, limit).forEach((x) => box.append(make(x))); if (l.length > limit) box.append(el('button', { class: 'btn line more', type: 'button', on: { click: () => { limit += 60; render(); } } }, `Xem thêm ${num(Math.min(60, l.length - limit))} trong ${num(l.length - limit)} mục còn lại`)); if (!l.length) { $('none').hidden = false; $('none').textContent = emptyText(); }
  }
  function weaveTickets() { document.querySelectorAll('#tickets .pair').forEach((p, i) => { if (i > 5) return; const d = i * 70, a = p.querySelector('.tk.bank'), b = p.querySelector('.tk.order'); M.run(a, [{ translate: '0 -18px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 460, delay: d }); M.run(b, [{ translate: '0 34px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 560, delay: d + 90 }); M.run(p.querySelector('.tie svg'), [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], { duration: 420, delay: d + 160 }); M.run(p.querySelector('.tie p'), [{ opacity: 0, translate: '-6px 0' }, { opacity: 1, translate: '0 0' }], { duration: 300, delay: d + 340 }); }); }

  /* ---------- Chạy đối soát: chia nhỏ theo từng nhịp 12 ms nên trang không đứng ---------- */
  const breathe = () => new Promise((ok) => { if (window.MessageChannel && !document.hidden) { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); } else setTimeout(ok, 0); });
  async function run() {
    if (busy || S.res) return; const mine = ++runs; busy = mine; const label = (s) => ['b-run', 'b-run2'].forEach((i) => { $(i).firstChild.textContent = s; $(i).setAttribute('aria-busy', String(!!busy)); }); label('Đang ghép…');
    try {
      const it = C.matchSteps(S.tx, S.orders); let r = it.next(), t = performance.now(), shown = t; while (!r.done) { r = it.next(); const n = performance.now(); if (n - t > 12) { if (n - shown > 120) { label(`Đang ghép ${Math.round((r.done ? 1 : r.value) * 100)}%`); shown = n; } await breathe(); if (mine !== runs) return; t = performance.now(); } }
      toLoom(); const from = snap(); S.res = r.value; S.filter = 'all'; S.dirty = !S.sample; limit = 40; clearSel(); figures(1500); tabs(); if (phone()) { render(); weaveTickets(); } else move(from, { shoot: 440, dur: 640 }); M.run($('miss'), [{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 420 });
      say(`Đã ghép xong. ${sum.sure.length} cặp đã khớp, ${sum.check.length} chỗ cần xem lại, ${sum.unpaid.length} đơn chưa có tiền, ${sum.unknown.length} khoản chưa rõ của ai.`);
    } finally { if (!busy || busy === mine) { busy = 0; label('Đối soát'); } }
  }

  /* ---------- Sửa tay ---------- */
  const say = (s) => { $('say').textContent = s; };
  function toast(msg, undo) { const box = $('toasts'); if (undo) box.textContent = ''; while (box.children.length > 1) box.firstChild.remove(); const t = el('div', { class: 'toast' }, el('p', {}, msg)), gone = () => t.remove(); if (undo) t.append(el('button', { type: 'button', on: { click: () => { gone(); undo(); } } }, 'Hoàn tác')); box.append(t); M.run(t, [{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 260 }); setTimeout(gone, undo ? 9000 : 5000); }
  function commit(res, msg, fresh) { const from = snap(); past.push(S.res); if (past.length > 100) past.shift(); S.res = res; S.dirty = !S.sample; clearSel(); figures(true); tabs(); if (phone()) M.flip($('tickets'), render, { duration: 380 }); else move(from, fresh ? { shoot: 300, dur: 460, fresh: new Set(fresh) } : {}); if (msg) toast(msg, undo); }
  function undo() { if (!past.length) return; const from = snap(); S.res = past.pop(); clearSel(); if (!S.res) { figures(); tabs(); render(); return; } figures(true); tabs(); if (phone()) M.flip($('tickets'), render, { duration: 380 }); else move(from, {}); say('Đã hoàn tác.'); }
  const nameOf = (o) => o.code || o.name || 'đơn không mã';
  function act(kind, gid, oid) {
    const g = group(gid); if (!g) return; const amt = vnd(g.t.reduce((a, i) => a + S.T.get(i).in, 0));
    if (kind === 'yes') commit(C.accept(S.res, gid), `Đã nhận: ${amt} là của ${g.o.map((i) => nameOf(S.O.get(i))).join(', ')}.`, [gid]);
    else if (kind === 'no') commit(C.reject(data(), S.res, gid), g.o.length ? `Đã bỏ nối ${amt} với ${g.o.map((i) => nameOf(S.O.get(i))).join(', ')}.` : `Đã chuyển ${amt} sang nhóm chưa rõ của ai.`);
    else if (kind === 'cand') { const res = C.link(data(), S.res, g.t, [oid]); commit(res, `Đã nối ${amt} với ${nameOf(S.O.get(oid))}.`, ['g' + (res.seq - 1)]); }
  }
  function linkPicked() { if (!sel.t.length || !sel.o.length) return; const res = C.link(data(), S.res, sel.t, sel.o), g = res.groups[res.groups.length - 1]; commit(res, `Đã nối tay ${sel.t.length} khoản với ${sel.o.length} đơn. ${g.short.replace('Bạn nối, ', '').replace(/^./, (c) => c.toUpperCase())}.`, [g.id]); }

  /* ---------- Chọn và bàn soi ---------- */
  function clearSel() { sel = { g: null, t: [], o: [] }; hot = null; dock(); }
  const picking = () => sel.t.length + sel.o.length > 0;
  function toggle(id) { const l = id[0] === 't' ? 't' : 'o', a = sel[l]; sel = Object.assign({}, sel, { g: null, [l]: a.includes(id) ? a.filter((x) => x !== id) : a.concat(id) }); }
  function tapRow(k, gid) { if (!S.res) { const t = S.T.get(k) || S.O.get(k); if (t) toast('Bấm “Đối soát” trước, rồi bạn xem và sửa từng cặp ở đây.'); return; } if (gid && !(picking() && /^[to]\d/.test(k))) sel = { g: sel.g === gid ? null : gid, t: [], o: [] }; else if (/^[to]\d/.test(k)) toggle(k); hot = null; dock(); refresh(); clear(k, gid); }
  // Bàn soi không được che mất dòng vừa bấm.
  function clear(k, gid) { const d = $('dock'); if (d.hidden || anim) return; const e = [...document.querySelectorAll('#rows [data-k], #tickets [data-k]')].find((x) => (k ? x.dataset.k === k : x.dataset.g === gid)); if (!e) return; const over = e.getBoundingClientRect().bottom + 16 - (window.innerHeight - d.getBoundingClientRect().height); if (over > 0) window.scrollBy({ top: over, behavior: M.reduced ? 'auto' : 'smooth' }); }
  function refresh() { if (phone()) document.querySelectorAll('#tickets .tk').forEach((e) => { const p = sel.t.includes(e.dataset.k) || sel.o.includes(e.dataset.k); e.classList.toggle('pick', p); if (!e.disabled) e.setAttribute('aria-pressed', String(p)); }); else if (!anim) paint(); }
  function dock() {
    const d = $('dock'), was = d.hidden, g = group(sel.g), show = !!g || picking(); d.textContent = ''; d.hidden = !show; document.body.classList.toggle('has-dock', show); if (!show) return;
    const tl = (g ? g.t : sel.t).map((i) => S.T.get(i)), ol = (g ? g.o : sel.o).map((i) => S.O.get(i)), ta = tl.reduce((a, t) => a + t.in, 0), oa = ol.reduce((a, o) => a + o.amount, 0);
    const bank = el('div', { class: 'col bankc' }, el('h3', {}, tl.length > 1 ? `${tl.length} khoản trên sao kê, cộng ${vnd(ta)}` : 'Trên sao kê'), tl.map((t) => el('div', { class: 'ln' }, el('p', { class: 'a' }, vnd(t.in)), marked(t, g ? g.id : null, el('p', { class: 'big' })), el('p', { class: 'm' }, [C.showDate(t.d) + (t.time ? ' ' + t.time : ''), t.ref && 'mã GD ' + t.ref, 'dòng ' + t.row].filter(Boolean).join(' · ')))));
    const ord = el('div', { class: 'col orderc' }, el('h3', {}, ol.length > 1 ? `${ol.length} đơn, cộng ${vnd(oa)}` : g && !ol.length ? 'Các đơn có thể' : 'Đơn hàng'), ol.map((o) => el('div', { class: 'ln' }, el('p', { class: 'a' }, vnd(o.amount)), el('p', { class: 'big' }, [o.code, o.name].filter(Boolean).join(' · ')), el('p', { class: 'm' }, [o.d != null && 'đặt ' + C.showDate(o.d), o.phone, 'dòng ' + o.row].filter(Boolean).join(' · ')), S.res.onotes[o.id] ? el('p', { class: 'm' }, S.res.onotes[o.id]) : null)));
    const mid = el('div', { class: 'mid3' });
    if (g) {
      if (!g.o.length) g.cands.forEach((c) => { const o = S.O.get(c.o); ord.append(el('div', { class: 'ln' }, el('p', { class: 'big' }, [o.code, o.name, vnd(o.amount)].filter(Boolean).join(' · ')), el('p', { class: 'm' }, c.why))); });
      const df = ta - oa; mid.append(el('p', { class: 'tag ' + g.level }, g.level === 'check' ? 'Cần xem lại' : g.by === 'user' ? 'Bạn đã xác nhận' : 'Chắc chắn')); if (ol.length && df) mid.append(el('p', { class: 'diff bad' }, `${df < 0 ? 'Thiếu' : 'Thừa'} ${vnd(Math.abs(df))}`)); mid.append(el('p', { class: 'why' }, g.reason));
      mid.append(el('div', { class: 'acts' }, g.level === 'check' && ol.length ? el('button', { class: 'btn main', type: 'button', data: { act: 'yes', g: g.id } }, 'Đúng, nhận') : null, el('button', { class: 'btn line', type: 'button', data: { act: 'no', g: g.id } }, g.level === 'sure' ? 'Gỡ nối' : ol.length ? 'Không phải' : 'Không đơn nào'), el('button', { class: 'btn line', type: 'button', id: 'k-other', on: { click: () => { sel = { g: null, t: g.t.slice(), o: [] }; if (phone()) S.filter = 'unpaid'; dock(); tabs(); render(); say('Chọn một hoặc nhiều đơn rồi bấm Nối tay.'); } } }, 'Nối với đơn khác')));
    } else {
      if (!tl.length) bank.append(el('p', { class: 'hintc' }, 'Chọn một khoản tiền bên sao kê')); if (!ol.length) ord.append(el('p', { class: 'hintc' }, 'Chọn một hoặc nhiều đơn hàng')); const df = ta - oa;
      if (tl.length && ol.length) mid.append(el('p', { class: 'diff' + (df ? ' bad' : '') }, df === 0 ? 'Vừa khớp' : `${df < 0 ? 'Thiếu' : 'Thừa'} ${vnd(Math.abs(df))}`)); else mid.append(el('p', { class: 'why' }, tl.length === 1 && S.res.notes[tl[0].id] ? S.res.notes[tl[0].id] : ol.length === 1 ? 'Chưa thấy khoản nào khớp với đơn này.' : 'Chọn ở cả hai bên để nối.'));
      const other = phone() ? (tl.length && !ol.length ? ['unpaid', 'Chọn đơn'] : ol.length && !tl.length ? ['unknown', 'Chọn khoản tiền'] : null) : null;
      mid.append(el('div', { class: 'acts' }, tl.length && ol.length ? el('button', { class: 'btn main', type: 'button', id: 'k-link', on: { click: linkPicked } }, icon('link'), 'Nối tay') : null, other ? el('button', { class: 'btn main', type: 'button', id: 'k-side', on: { click: () => setFilter(other[0]) } }, other[1]) : null, ol.length === 1 && !tl.length ? el('button', { class: 'btn line', type: 'button', id: 'k-remind', on: { click: () => copy(C.remind(S.template, ol[0]), 'Đã chép tin nhắc.') } }, icon('copy'), 'Chép tin nhắc') : null));
    }
    d.append(el('div', { class: 'in3' }, bank, mid, ord, el('button', { class: 'x', type: 'button', 'aria-label': 'Bỏ chọn', on: { click: () => { clearSel(); refresh(); } } }, icon('x')))); if (was) M.run(d, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 320 });
  }

  /* ---------- Đưa bảng vào ---------- */
  const P = { tx: null, or: null }, KIND = { tx: 'statement', or: 'orders' }, HEAD = { tx: ['Sao kê ngân hàng', 'File Excel hoặc CSV tải từ ứng dụng ngân hàng'], or: ['Danh sách đơn hàng', 'File xuất từ nơi bạn bán hàng, hoặc bảng bạn tự ghi'] };
  const ROLE = { date: 'Ngày', desc: 'Nội dung', credit: 'Tiền vào', debit: 'Tiền ra', amount: 'Số tiền', sign: 'Cột ghi có/nợ', who: 'Tên người chuyển', ref: 'Mã giao dịch', code: 'Mã đơn', name: 'Tên khách', phone: 'Số điện thoại' }, letter = (i) => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
  const MAX = 20000;
  function take(side, rows, name) {
    const kind = KIND[side]; rows = rows.map((r) => r.map((c) => String(c == null ? '' : c))); if (!rows.some((r) => r.some((c) => c.trim()))) return fail(side, 'Bảng này trống. Hãy chọn file khác, hoặc chép cả vùng bảng rồi dán lại.'); if (rows.length > MAX) return fail(side, `Bảng có ${num(rows.length)} dòng, vượt mức ${num(MAX)} dòng. Hãy tách theo tuần hoặc theo tháng rồi làm từng phần.`);
    const junk = rows.slice(0, 40).join('').replace(/[^\u0000\ufffd]/g, '').length; if (junk > 8) return fail(side, 'File này không phải bảng tính. Hãy chọn file .xlsx hoặc .csv. Nếu ngân hàng chỉ cho PDF, thử tìm nút xuất Excel trong ứng dụng.');
    const det = C.detect(rows, kind), mem = (store.get('cot') || {})[det.key]; let map = Object.assign({}, det.map), known = false; if (mem && typeof mem === 'object' && Object.keys(mem).every((k) => C.ROLES[kind].includes(k) && Number.isInteger(mem[k]) && mem[k] >= 0 && mem[k] < det.width)) { map = Object.assign({}, mem); known = true; }
    P[side] = { rows, name, det, map, known, remember: true, err: '' }; read(side); panel(side);
  }
  function fail(side, msg) { P[side] = { err: msg }; panel(side); }
  function read(side) { const p = P[side]; p.missing = C.need(KIND[side], p.map); p.out = side === 'tx' ? C.readStatement(p.rows, p.det, p.map) : C.readOrders(p.rows, p.det, p.map); }
  async function takeFile(side, f) {
    if (!f) return; if (f.size > 25e6) return fail(side, 'File lớn hơn 25 MB. Hãy tách thành file nhỏ hơn.'); if (/\.(pdf|png|jpe?g|heic|docx?)$/i.test(f.name)) return fail(side, 'Chưa đọc được PDF, ảnh hay Word. Hãy xuất sao kê dạng Excel hoặc CSV, hoặc mở ra rồi chép bảng và dán vào ô bên dưới.');
    try { take(side, await X.readTable(f, f.name), f.name); } catch (e) { const m = String((e && e.message) || ''); fail(side, /\.xls đời cũ/.test(m) ? 'File .xls đời cũ chưa đọc được. Hãy mở bằng Excel, chọn Lưu thành .xlsx rồi đưa vào lại.' : 'Không đọc được file này, có thể file bị hỏng hoặc có mật khẩu. Hãy mở bằng Excel, lưu lại thành .xlsx không đặt mật khẩu rồi thử lần nữa.'); }
  }
  function panel(side) {
    const box = $('in-' + side), p = P[side], kind = KIND[side]; box.textContent = ''; box.append(el('h3', {}, HEAD[side][0]));
    if (!p || !p.rows) {
      const input = el('input', { type: 'file', class: 'vh', id: 'file-' + side, accept: '.xlsx,.xlsm,.csv,.tsv,.txt', on: { change: (e) => takeFile(side, e.target.files[0]) } }), drop = el('div', { class: 'drop' }, input, el('label', { class: 'btn line filebtn', htmlFor: 'file-' + side }, icon('file'), 'Chọn file'), el('p', {}, 'hoặc kéo file thả vào đây (.xlsx, .csv)'));
      ['dragenter', 'dragover'].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.classList.add('hot'); })); drop.addEventListener('dragleave', () => drop.classList.remove('hot')); drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('hot'); takeFile(side, e.dataTransfer.files[0]); });
      box.append(el('p', { class: 'sub' }, HEAD[side][1]), drop); if (p && p.err) box.append(el('p', { class: 'err', role: 'alert' }, p.err)); box.append(el('label', { class: 't', htmlFor: 'paste-' + side }, 'Hoặc dán từ bảng tính'), el('textarea', { id: 'paste-' + side, spellcheck: 'false', placeholder: side === 'tx' ? 'Ngày\tNội dung\tSố tiền\n05/12/2026\tDH1023 ck\t350.000' : 'Mã đơn\tKhách\tSố tiền\nDH1023\tLan\t350.000', on: { input: (e) => { const v = e.target.value; if (/\n/.test(v.trim())) take(side, X.parseCsv(v), 'bảng vừa dán'); } } })); ready(); return;
    }
    const o = p.out, n = o.items.length, m = p.map, st = el('div', { class: 'stat', id: 'stat-' + side });
    if (side === 'tx') { const k = o.items.filter((t) => t.in).length; st.append(el('p', {}, 'Đọc được ', el('b', {}, num(k)), ' khoản tiền vào, tổng ', el('b', {}, vnd(o.total)), n - k ? [', và ', el('b', {}, num(n - k)), ' khoản tiền ra'] : '', '.')); if (o.footer) st.append(el('p', { class: o.footer.ok ? 'okl' : 'warn' }, o.footer.ok ? 'Đúng bằng dòng tổng ghi trong file.' : `Dòng tổng trong file ghi ${vnd(o.footer.value)}, lệch ${vnd(Math.abs(o.footer.value - o.total))}. Kiểm lại cột tiền và các dòng bị bỏ qua.`)); if (o.unsigned) st.append(el('p', { class: 'warn' }, 'Cột số tiền không có dấu cộng trừ nên mọi khoản đang được coi là tiền vào. Nếu file có cột ghi nợ/có, chọn thêm bên dưới.')); }
    else { st.append(el('p', {}, 'Đọc được ', el('b', {}, num(n)), ' đơn, tổng ', el('b', {}, vnd(o.total)), '.')); if (o.dupCodes) st.append(el('p', { class: 'warn' }, `${num(o.dupCodes)} mã đơn xuất hiện nhiều dòng. Các đơn này sẽ luôn nằm ở nhóm cần xem.`)); }
    if (!n) st.append(el('p', { class: 'warn' }, p.missing.length ? 'Chưa đủ cột. Hãy chọn các cột viền đỏ bên dưới.' : 'Chưa đọc được dòng nào. Kiểm lại dòng tiêu đề và cột số tiền.')); if (p.known) st.append(el('p', { class: 'okl' }, 'Đã dùng lại cách chọn cột của lần trước.'));
    box.append(el('div', { class: 'file' }, el('b', {}, p.name), el('button', { class: 'btn line small', type: 'button', id: 'change-' + side, on: { click: () => { P[side] = null; panel(side); } } }, 'Đổi file')), st);
    const change = (role, v) => { m[role] = v; if (v == null) delete m[role]; else for (const k in m) if (k !== role && m[k] === v) delete m[k]; p.known = false; read(side); panel(side); const again = $(`m-${side}-${role}`); if (again) again.focus(); };
    const opts = (cur) => [el('option', { value: '' }, 'Không có')].concat(Array.from({ length: p.det.width }, (_, i) => el('option', { value: String(i), selected: cur === i }, `Cột ${letter(i)}${p.det.names[i] ? ': ' + p.det.names[i].slice(0, 40) : ''}`))), ex = (i) => p.rows.slice(p.det.start, p.det.start + 40).map((r) => String(r[i] || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 2).join('   ');
    const field = (role) => { const id = `m-${side}-${role}`, bad = p.missing.includes(role); return el('div', { class: 'mrow' + (bad ? ' need' : '') }, el('label', { htmlFor: id }, ROLE[role]), el('div', {}, el('select', { id, 'aria-invalid': bad ? 'true' : null, on: { change: (e) => change(role, e.target.value === '' ? null : +e.target.value) } }, opts(m[role])), bad ? el('p', { class: 'bad' }, 'Cần chọn cột này') : m[role] != null ? el('p', { class: 'ex' }, ex(m[role]) || 'cột này trống') : null)); };
    const hid = 'h-' + side, rowsOpt = p.rows.slice(0, 40).map((r, i) => [i, r.filter((c) => c.trim()).slice(0, 5).join(' | ').replace(/\s+/g, ' ').slice(0, 70)]).filter((x) => x[1]);
    const head = el('div', { class: 'mrow' }, el('label', { htmlFor: hid }, 'Dòng tiêu đề'), el('select', { id: hid, on: { change: (e) => { p.det = C.detectAt(p.rows, kind, +e.target.value); p.map = Object.assign({}, p.det.map); p.known = false; read(side); panel(side); } } }, el('option', { value: '-1', selected: p.det.header < 0 }, 'File không có dòng tiêu đề'), rowsOpt.map(([i, s]) => el('option', { value: String(i), selected: p.det.header === i }, `Dòng ${i + 1}: ${s}`))));
    const list = side === 'or' ? ['code', 'amount', 'name', 'phone', 'date'] : ['date', 'desc'].concat(m.credit != null || m.debit != null ? ['credit', 'debit', ...(m.credit == null ? ['amount'] : [])] : ['amount', 'sign', 'credit'], ['who', 'ref']);
    const must = side === 'or' ? ['code', 'amount'] : ['date', 'desc'], shown = (r) => m[r] != null || p.missing.includes(r) || must.includes(r) || (r === 'sign' && o.unsigned), extra = list.filter((r) => !shown(r));
    box.append(el('div', { class: 'map' }, el('p', {}, 'Cột nào là gì? Sửa nếu máy đoán sai.'), head, list.filter(shown).map(field), extra.length ? el('details', { class: 'xtra', open: !!p.xtra, on: { toggle: (e) => { p.xtra = e.target.open; } } }, el('summary', {}, `File có thêm cột khác? (${extra.map((r) => ROLE[r].toLowerCase()).join(', ')})`), extra.map(field)) : null));
    if (o.skipped.length) box.append(el('details', {}, el('summary', {}, `Bỏ qua ${num(o.skipped.length)} dòng, bấm để xem`), el('ul', {}, o.skipped.slice(0, 50).map((s) => el('li', {}, el('b', {}, `Dòng ${s.row}, ${s.why}: `), s.text)), o.skipped.length > 50 ? el('li', {}, `và ${num(o.skipped.length - 50)} dòng nữa`) : null)));
    box.append(el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: p.remember, on: { change: (e) => { p.remember = e.target.checked; } } }), el('span', {}, 'Lần sau gặp mẫu file này thì chọn cột giống vậy. Chỉ nhớ tên cột, không nhớ dữ liệu bên trong.'))); ready();
  }
  const good = (side) => { const p = P[side]; return p && p.out && !p.missing.length && (side === 'tx' ? p.out.total > 0 : p.out.items.length > 0); };
  function ready() { const a = good('tx'), b = good('or'); $('b-weave').disabled = !(a && b); $('in-msg').textContent = a && b ? '' : a ? 'Còn thiếu danh sách đơn hàng.' : b ? 'Còn thiếu sao kê ngân hàng.' : 'Đưa cả hai bảng vào để bắt đầu.'; }
  function go(v) { const im = v === 'in'; $('v-in').hidden = !im; $('v-loom').hidden = im; $('runbar').hidden = im || !!S.res; $('sample-note').hidden = im || !S.sample; if (im) { $('saved-note').hidden = true; clearSel(); panel('tx'); panel('or'); } else { figures(); tabs(); render(); $('runbar').hidden = !!S.res; } window.scrollTo(0, 0); }
  function openIn() { runs++; busy = 0; M.scene(() => { go('in'); const h = $('in-h'); h.tabIndex = -1; h.focus({ preventScroll: true }); }); }
  function weave() {
    if (!good('tx') || !good('or')) return; const mem = store.get('cot') || {}; for (const s of ['tx', 'or']) if (P[s].remember) mem[P[s].det.key] = P[s].map; const keys = Object.keys(mem); keys.slice(0, Math.max(0, keys.length - 40)).forEach((k) => delete mem[k]); store.set('cot', mem);
    const old = S.sample ? null : keep(); setData(P.tx.out.items, P.or.out.items, { tx: P.tx.name, orders: P.or.name }, false); P.tx = P.or = null; go('loom'); return run().then(() => { if (old) toast('Đã thay bằng hai bảng mới.', () => bring(old)); });
  }

  /* ---------- Xuất, nhắc, lưu ---------- */
  function download(bytes, name, type) { const a = el('a', { href: URL.createObjectURL(new Blob([bytes], { type })), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  const stamp = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
  async function copy(text, ok) { try { await navigator.clipboard.writeText(text); toast(ok); return true; } catch (e) { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); $('copytext').value = text; $('d-copy').showModal(); $('copytext').focus(); $('copytext').select(); return false; } }
  function owe() {
    const l = C.owing(data(), S.res), box = $('owe'); box.textContent = ''; if (!l.length) box.append(el('li', {}, el('p', {}, 'Không có đơn nào cần nhắc.')));
    l.slice(0, 200).forEach((x) => box.append(el('li', {}, el('span', {}, el('b', {}, x.o.code || 'không mã'), ' ' + x.o.name, el('small', {}, [x.maybe ? 'có khoản cần xem lại trước khi nhắc' : '', x.partial ? 'đã nhận một phần' : x.o.d != null ? 'đặt ' + C.showDate(x.o.d) : '', x.o.phone].filter(Boolean).join(' · '))), el('span', { class: 'a' }, vnd(x.owed)), el('button', { class: 'btn line small', type: 'button', on: { click: () => copy(C.remind(S.template, x.o, x.owed), `Đã chép tin nhắc ${nameOf(x.o)}.`) } }, icon('copy'), 'Chép tin')))); if (l.length > 200) box.append(el('li', {}, el('p', {}, `và ${num(l.length - 200)} đơn nữa. Xuất Excel để xem đủ.`)));
  }
  function restore(o) { const b = C.readBackup(o); setData(b.tx, b.orders, b.names, false); S.res = b.res; S.template = b.template; $('sample-note').hidden = $('saved-note').hidden = true; go('loom'); return b; }
  // Ảnh chụp cả phiên, để thay dữ liệu xong vẫn quay lại được.
  const keep = () => ({ tx: S.tx, orders: S.orders, names: S.names, res: S.res, template: S.template, dirty: S.dirty }), bring = (k) => { setData(k.tx, k.orders, k.names, false); S.res = k.res; S.template = k.template; S.dirty = k.dirty; $('sample-note').hidden = true; go('loom'); };
  function savedNote() { const s = store.get('phien'); $('saved-note').hidden = !s; if (s) { const d = new Date(s.savedAt); $('saved-text').textContent = `Có bản bạn đã lưu trên máy này${isNaN(d) ? '' : ' lúc ' + d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}.`; } }
  function wipe() { const s = store.get('phien'); if (!s) { toast('Trên trình duyệt này chưa có bản nào được lưu.'); return; } store.del('phien'); savedNote(); toast('Đã xóa bản lưu trên trình duyệt này.', () => { store.set('phien', s); savedNote(); }); }

  /* ---------- Gắn sự kiện ---------- */
  $('b-run').addEventListener('click', run); $('b-run2').addEventListener('click', run); $('b-open').addEventListener('click', openIn); $('b-start').addEventListener('click', openIn); $('b-back').addEventListener('click', () => M.scene(() => go('loom'))); $('b-weave').addEventListener('click', weave);
  $('b-reset').addEventListener('click', () => { const was = S.res, from = snap(), h = past; toLoom(); S.res = null; past = []; clearSel(); figures(); tabs(); move(from, { dur: 560 }); toast('Đã tháo hết các cặp.', () => { S.res = was; past = h; figures(true); tabs(); render(); }); });
  $('q').addEventListener('input', (e) => { S.q = e.target.value; limit = 40; render(); });
  $('b-export').addEventListener('click', () => { $('dx-sum').textContent = `Tiền vào ${vnd(sum.total)} = ${num(sum.S.sure.t)} + ${num(sum.S.check.t)} + ${num(sum.unknownSum)}`; $('d-export').showModal(); }); $('b-remind').addEventListener('click', () => { $('tpl').value = S.template; owe(); $('d-remind').showModal(); }); $('b-save').addEventListener('click', () => { $('s-err').textContent = ''; $('d-save').showModal(); });
  $('x-xlsx').addEventListener('click', () => { download(X.writeXlsx(C.exportRows(data(), S.res), 'Đối soát'), `doi-soat-${stamp()}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); $('d-export').close(); toast('Đã tạo file Excel, xem trong mục tải xuống.'); });
  $('x-csv').addEventListener('click', () => { download(X.toCsv(C.exportRows(data(), S.res)), `doi-soat-${stamp()}.csv`, 'text/csv;charset=utf-8'); $('d-export').close(); toast('Đã tạo file CSV, xem trong mục tải xuống.'); });
  $('tpl').addEventListener('input', (e) => { S.template = e.target.value; });
  $('s-local').addEventListener('click', () => { if (store.set('phien', C.backup(S))) { S.dirty = false; $('d-save').close(); toast('Đã lưu trên trình duyệt này.'); } else $('s-err').textContent = 'Trình duyệt không cho lưu hoặc đã đầy bộ nhớ. Hãy dùng Sao lưu ra file.'; });
  $('s-wipe').addEventListener('click', () => { $('d-save').close(); wipe(); }); $('b-forget').addEventListener('click', wipe);
  $('s-down').addEventListener('click', () => { download(JSON.stringify(C.backup(S)), `doi-soat-sao-luu-${stamp()}.json`, 'application/json'); S.dirty = false; $('d-save').close(); toast('Đã tạo file sao lưu. File này chứa sao kê, hãy cất cẩn thận.'); });
  $('s-up').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let o; try { o = JSON.parse(await f.text()); } catch (x) { $('s-err').textContent = 'Không đọc được file này. Hãy chọn file .json mà bạn đã tải bằng nút Sao lưu ra file.'; return; } try { const old = S.sample ? null : keep(); restore(o); $('d-save').close(); toast('Đã khôi phục bản sao lưu.', old && (() => bring(old))); } catch (x) { $('s-err').textContent = x.message; } });
  $('b-resume').addEventListener('click', () => { try { const old = S.sample ? null : keep(); restore(store.get('phien')); toast('Đã mở lại bản đã lưu.', old && (() => bring(old))); } catch (x) { toast(x.message); } });
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close())); document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

  const main = $('v-loom'), gOf = (e) => { const x = e.target.closest && e.target.closest('[data-g]'); return x ? x.dataset.g : null; };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) { e.stopPropagation(); act(b.dataset.act, b.dataset.g, b.dataset.o); } });
  main.addEventListener('click', (e) => { if (e.target.closest('[data-act],.bar,.beam')) return; const r = e.target.closest('[data-k]'), g = gOf(e); if (r && !r.classList.contains('out') && !/^[him]:/.test(r.dataset.k)) tapRow(r.dataset.k, r.dataset.g); else if (g) tapRow('', g); });
  main.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('row')) { e.preventDefault(); tapRow(e.target.dataset.k, e.target.dataset.g); } });
  const glow = (g) => { if (g !== hot) { hot = g; lights(); } }; $('loom').addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') glow(gOf(e)); }); $('loom').addEventListener('pointerleave', () => glow(null)); $('loom').addEventListener('focusin', (e) => glow(gOf(e))); $('loom').addEventListener('focusout', () => glow(null));
  document.addEventListener('keydown', (e) => { const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || ''); if (e.key === 'Escape' && !document.querySelector('dialog[open]') && (sel.g || picking())) { clearSel(); refresh(); } if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !typing && past.length) { e.preventDefault(); undo(); } });
  let tick = 0; const later = () => { if (tick) return; tick = requestAnimationFrame(() => { tick = 0; if (phone() || $('v-loom').hidden) return; if (anim) { if (Math.abs(window.scrollY - anim.at) > 160) anim.stop(true); return; } paint(); }); };
  window.addEventListener('scroll', later, { passive: true }); let wide = phone(); window.addEventListener('resize', () => { if ($('v-loom').hidden) return; if (wide !== phone()) { wide = phone(); tabs(); } if (anim) anim.stop(); render(); });
  ['dragover', 'drop'].forEach((n) => window.addEventListener(n, (e) => { if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files')) e.preventDefault(); }));
  window.addEventListener('beforeunload', (e) => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- Mở trang ---------- */
  (function start() {
    const a = C.detect(SAMPLE.statement, 'statement'), b = C.detect(SAMPLE.orders, 'orders'); setData(C.readStatement(SAMPLE.statement, a).items, C.readOrders(SAMPLE.orders, b).items, { tx: 'dữ liệu mẫu', orders: 'dữ liệu mẫu' }, true); figures(); tabs(); render(); savedNote();
    if (!phone()) { M.stagger(rowBox.querySelectorAll('.row.bank'), [{ transform: 'translateX(-22px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { each: 18, duration: 480 }); M.stagger(rowBox.querySelectorAll('.row.order'), [{ transform: 'translateX(22px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { each: 18, duration: 480 }); M.run(svg, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 360 }); M.run($('b-run'), [{ scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 480, delay: 320, easing: M.ease.spring }); }
  })();
  window.DoiSoatApp = { get state() { return S; }, get sel() { return sel; }, get layout() { return lay; }, run, take, takeFile, restore, undo, weave, setFilter, tapRow, render };
})();
