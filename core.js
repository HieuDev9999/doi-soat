/* core.js: phần tính toán của Đối soát, không đụng tới giao diện. MIT.
   Ba việc: đọc bảng (detect, readStatement, readOrders), ghép (match), sửa tay (accept, reject, link).
   Tiền là số nguyên VND. Mọi bước đều xác định: cùng dữ liệu vào thì cùng kết quả ra. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.DoiSoatCore = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DAY = 864e5, two = (n) => String(n).padStart(2, '0');
  const vnd = (n) => Math.round(n).toLocaleString('vi-VN').replace(/\u00a0/g, '.') + '\u00a0đ';

  /* ---------- Chữ ---------- */
  const foldCache = new Map();
  // Một ký tự thành đúng một ký tự in hoa không dấu, hoặc rỗng nếu chỉ là dấu rời.
  function foldChar(c) {
    let r = foldCache.get(c); if (r !== undefined) return r;
    if (c === 'đ' || c === 'Đ' || c === 'ð' || c === 'Ð') r = 'D';
    else { const s = c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); r = s ? s[0].toUpperCase()[0] : ''; }
    foldCache.set(c, r); return r;
  }
  function fold(s) { let r = ''; s = String(s == null ? '' : s); for (let i = 0; i < s.length; i++) r += foldChar(s[i]); return r; }
  const isDigit = (c) => c >= '0' && c <= '9', isAlpha = (c) => c >= 'A' && c <= 'Z', isAl = (c) => c !== undefined && (isDigit(c) || isAlpha(c));
  // f: bản không dấu; at[i]: vị trí trong chuỗi gốc; sq: chỉ còn chữ và số; sqf[i]: vị trí trong f.
  function index(raw) {
    let f = '', sq = ''; const at = [], sqf = [];
    for (let i = 0; i < raw.length; i++) { const c = foldChar(raw[i]); if (!c) continue; if (isAl(c)) { sq += c; sqf.push(f.length); } f += c; at.push(i); }
    return { raw, f, at, sq, sqf, end: (i) => (i + 1 < at.length ? at[i + 1] : raw.length) };
  }
  const squeeze = (s) => fold(s).replace(/[^A-Z0-9]/g, '');
  const label = (s) => fold(s).toLowerCase().replace(/[^a-z0-9+/-]+/g, ' ').trim();

  /* ---------- Số tiền và ngày ---------- */
  function parseMoney(v) {
    if (typeof v === 'number') return Number.isFinite(v) && Math.abs(v) < 1e13 ? Math.round(v) : null;
    let s = String(v == null ? '' : v).trim().toLowerCase().replace(/[\u00a0\u202f\s']/g, ''); if (!s) return null;
    let sign = 1; if (/^\(.*\)$/.test(s)) { sign = -1; s = s.slice(1, -1); }
    s = s.replace(/(vnđ|vnd|₫|đồng|dong|đ|d)$/, '').replace(/^(vnđ|vnd|₫)/, '').replace(/(vnđ|vnd|₫|đ)$/, '');
    let m = /^[-−–]|[-−–]$/.exec(s); if (m) { sign = -sign; s = s.replace(/^[-−–]|[-−–]$/, ''); } else s = s.replace(/^\+|\+$/, '');
    s = s.replace(/^(vnđ|vnd|₫)/, '');
    if (/^\d+(\.\d+)?e\+?\d+$/.test(s)) { const n = Number(s); return n < 1e13 ? sign * Math.round(n) : null; }
    if ((m = /^(\d+(?:[.,]\d+)?)(k|nghìn|nghin|ngàn|tr|triệu|trieu)(\d{0,3})$/.exec(s))) {
      const u = m[2][0] === 'k' || m[2][0] === 'n' ? 1e3 : 1e6, tail = m[3] ? Number('0.' + m[3]) : 0; return sign * Math.round((Number(m[1].replace(',', '.')) + tail) * u);
    }
    if (!/^\d[\d.,]*$/.test(s)) return null;
    const dots = s.split('.').length - 1, commas = s.split(',').length - 1; let dec = '';
    if (dots && commas) { const last = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ','; if (s.split(last).length === 2 && s.length - s.lastIndexOf(last) - 1 !== 3) dec = last; }
    else if (dots + commas === 1) { const c = dots ? '.' : ',', [a, b] = s.split(c); if (b.length !== 3 || a.length > 3 || a === '0') dec = c; }
    let whole = s, frac = ''; if (dec) [whole, frac] = s.split(dec);
    const parts = whole.split(/[.,]/); if (parts.length > 1 && (parts[0].length > 3 || parts.slice(1).some((p) => p.length !== 3))) return null;
    const n = Number(parts.join('') + '.' + (frac || '0')); return n < 1e13 ? sign * Math.round(n) : null;
  }
  const iso = (d) => { const x = new Date(d * DAY); return `${x.getUTCFullYear()}-${two(x.getUTCMonth() + 1)}-${two(x.getUTCDate())}`; };
  const showDate = (d) => { if (d == null) return ''; const x = new Date(d * DAY); return `${two(x.getUTCDate())}/${two(x.getUTCMonth() + 1)}/${x.getUTCFullYear()}`; };
  function toDay(y, m, d) { if (y < 100) y += 2000; if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null; const t = Date.UTC(y, m - 1, d), x = new Date(t); return x.getUTCDate() === d ? Math.round(t / DAY) : null; }
  function parseDate(v, order) {
    const s = String(v == null ? '' : v).trim(); if (!s) return null; const tm = /(?:^|[^\d])(\d{1,2}):(\d{2})(?::\d{2})?/.exec(s), time = tm && +tm[1] < 24 ? two(+tm[1]) + ':' + tm[2] : ''; let m, d = null;
    if ((m = /(?:^|\D)(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s))) d = toDay(+m[1], +m[2], +m[3]);
    else if ((m = /(?:^|\D)(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/.exec(s))) d = order === 'mdy' ? toDay(+m[3], +m[1], +m[2]) : toDay(+m[3], +m[2], +m[1]);
    else if ((m = /^(\d{4})(\d{2})(\d{2})(?:\d{4,6})?$/.exec(s))) d = toDay(+m[1], +m[2], +m[3]);
    else if ((m = /^(\d{5})(?:\.\d+)?$/.exec(s)) && +m[1] > 36000 && +m[1] < 62000) d = +m[1] - 25569;
    return d == null ? null : { d, time };
  }
  function dateOrder(vals) { let a = 0, b = 0; for (const v of vals) { const m = /^\D*(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/.exec(String(v || '')); if (m) { if (+m[1] > 12) a++; if (+m[2] > 12) b++; } } return b && !a ? 'mdy' : 'dmy'; }
  function parsePhone(v) { let s = String(v == null ? '' : v).replace(/\D/g, ''); if (/^84\d{9}$/.test(s)) s = '0' + s.slice(2); else if (/^[35789]\d{8}$/.test(s)) s = '0' + s; return /^0\d{9}$/.test(s) ? s : ''; }

  /* ---------- Tìm cột ---------- */
  // [mẫu, điểm]. Cột được điểm cao nhất cho vai trò nào thì nhận vai trò đó.
  const W = (s) => new RegExp('(?:^| )(?:' + s + ')(?: |$)');
  const RULES = {
    statement: {
      balance: [[W('so du|balance'), 30]],
      credit: [[W('ghi co|phat sinh co|ps co|tien vao|ps tang|phat sinh tang|credit|credits|deposit|so tien vao|tien co'), 25], [/^(co|thu)$/, 20]],
      debit: [[W('ghi no|phat sinh no|ps no|tien ra|ps giam|phat sinh giam|debit|debits|withdrawal|so tien ra|tien no'), 25], [/^(no|chi)$/, 20]],
      sign: [[/^(no ?\/ ?co|co ?\/ ?no|dr ?\/ ?cr|cr ?\/ ?dr|d ?\/ ?c|c ?\/ ?d|\+ ?\/ ?-|loai|loai gd|loai giao dich|dau|type|transaction type)$/, 22]],
      ref: [[W('tham chieu|ma giao dich|ma gd|so ct|so but toan|but toan|chung tu|so giao dich|so gd|reference|ref|ref no|transaction id|trace|transaction no|tnx no'), 18]],
      who: [[W('ten doi ung|nguoi chuyen|nguoi gui|ten tai khoan doi ung|ten tk doi ung|ten nguoi chuyen|ten don vi doi ung|counterparty|sender|ten nguoi chuyen nguoi nhan|doi tac'), 19]],
      date: [[W('ngay giao dich|ngay gd|transaction date|tnx date|ngay gio'), 17], [W('ngay|date|thoi gian|time'), 14]],
      amount: [[W('so tien|amount|gia tri|phat sinh|gia tri giao dich'), 13]],
      desc: [[W('noi dung|description|dien giai|mo ta|remark|remarks|narrative|details'), 16], [W('chi tiet|ghi chu'), 11]],
    },
    orders: {
      skip: [[W('san pham|mat hang|hang hoa|sku|van don|so luong|sl|dia chi|don gia|phi ship|phi van chuyen|giam gia|nhan vien'), 40]],
      code: [[W('ma don|ma don hang|so don|so don hang|order id|order code|order no|order number|ma hoa don|so hoa don|ma hd|ma dh'), 25], [W('order|code'), 15], [/^(ma|don|don hang|id)$/, 15]],
      amount: [[W('con lai|con phai thu|phai thu|can thu|con thieu|cong no'), 27], [W('tong tien|thanh tien|tong cong|tong thanh toan|khach phai tra|total'), 22], [W('so tien|gia tri|amount|tong|tien|tri gia'), 14]],
      phone: [[W('so dien thoai|dien thoai|sdt|so dt|dt|phone|mobile|tel|di dong'), 24]],
      name: [[W('ten khach|ten kh|khach hang|ho ten|ho va ten|nguoi nhan|nguoi mua|ten nguoi mua|ten nguoi nhan|customer|buyer|khach'), 20], [/^(ten|name|kh)$/, 15]],
      date: [[W('ngay dat|ngay tao|ngay dat hang|ngay ban|order date|created at'), 20], [W('ngay|date|thoi gian|time'), 14]],
    },
  };
  const ROLES = { statement: ['date', 'desc', 'credit', 'debit', 'amount', 'sign', 'who', 'ref', 'balance'], orders: ['code', 'amount', 'name', 'phone', 'date'] };
  const cell = (r, i) => (r && i != null && i >= 0 && r[i] != null ? String(r[i]) : '');
  function assignRoles(kind, cells) {
    const c = []; cells.forEach((t, i) => { const s = label(t); if (!s || s.length > 60) return; for (const role in RULES[kind]) for (const [re, p] of RULES[kind][role]) if (re.test(s)) { c.push({ role, i, p: p - i * 0.01 - s.length * 0.02 }); break; } });
    c.sort((a, b) => b.p - a.p || a.i - b.i); const map = {}, used = new Set();
    for (const x of c) { if (used.has(x.i)) continue; if (x.role === 'skip') { used.add(x.i); continue; } if (map[x.role] == null) { map[x.role] = x.i; used.add(x.i); } }
    return map;
  }
  const moneyish = (s) => { s = String(s || '').trim(); return /\d/.test(s) && !/[/:]/.test(s) && parseMoney(s) != null && (Math.abs(parseMoney(s)) >= 1000 || /^[-+]?0([.,]0+)?$/.test(s)); };
  function columnStats(rows, from) {
    const n = Math.max(0, ...rows.slice(from, from + 60).map((r) => r.length)), out = [];
    for (let i = 0; i < n; i++) { const v = rows.slice(from, from + 200).map((r) => cell(r, i).trim()).filter(Boolean), k = v.length || 1;
      out.push({ i, n: v.length, date: v.filter((x) => /[-/.]/.test(x) && parseDate(x)).length / k, money: v.filter(moneyish).length / k, phone: v.filter((x) => parsePhone(x)).length / k, code: v.filter((x) => /\d/.test(x) && x.length <= 24 && !/\s.*\s/.test(x) && !parsePhone(x)).length / k, uniq: new Set(v).size / k, len: v.reduce((a, x) => a + x.length, 0) / k, neg: v.filter((x) => /^[-−(]/.test(x)).length }); }
    return out;
  }
  // Đoán theo nội dung cột, dùng khi file không có dòng tiêu đề hoặc tiêu đề thiếu.
  function guessByContent(kind, rows, from, map) {
    const st = columnStats(rows, from).filter((c) => c.n), used = new Set(Object.values(map)), free = () => st.filter((c) => !used.has(c.i)), take = (role, c) => { if (c && map[role] == null) { map[role] = c.i; used.add(c.i); } }, best = (f, min) => { const l = free().map((c) => [f(c), c]).filter((x) => x[0] >= min).sort((a, b) => b[0] - a[0] || a[1].i - b[1].i); return l[0] && l[0][1]; };
    if (map.date == null) take('date', best((c) => c.date, 0.7));
    if (kind === 'orders') {
      if (map.phone == null) take('phone', best((c) => c.phone, 0.6));
      if (map.amount == null) take('amount', best((c) => (c.phone > 0.3 ? 0 : c.money), 0.8));
      if (map.code == null) take('code', best((c) => (c.date > 0.5 ? 0 : c.code * c.uniq), 0.6));
      if (map.name == null) take('name', best((c) => (c.money > 0.3 || c.phone > 0.3 || c.date > 0.3 || c.code > 0.4 ? 0 : 1), 1));
    } else {
      if (map.desc == null) take('desc', best((c) => (c.money > 0.5 || c.date > 0.5 ? 0 : c.len), 8));
      if (map.credit == null && map.amount == null) take('amount', best((c) => (c.money >= 0.8 ? c.money + (c.neg ? 1 : 0) : 0), 0.8));
    }
    return map;
  }
  const need = (kind, m) => (kind === 'orders' ? [m.amount == null && 'amount', m.code == null && m.name == null && m.phone == null && 'code'] : [m.desc == null && 'desc', m.credit == null && m.amount == null && 'amount']).filter(Boolean);
  /** Tìm dòng tiêu đề và vai trò từng cột. header = -1 khi file không có dòng tiêu đề. */
  function detect(rows, kind) {
    let best = null;
    for (let r = 0; r < Math.min(rows.length, 60); r++) {
      const a = rows[r] || [], filled = a.filter((c) => String(c || '').trim()).length; if (filled < 2) continue;
      for (const two2 of [false, true]) {
        let cells = a; if (two2) { const b = rows[r + 1]; if (!b || !b.some((c) => String(c || '').trim()) || b.some((c) => moneyish(c) || parseDate(c))) continue; cells = Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (cell(a, i) + ' ' + cell(b, i)).trim()); if (Object.keys(assignRoles(kind, a)).length >= Object.keys(assignRoles(kind, cells)).length) continue; }
        const map = assignRoles(kind, cells), k = Object.keys(map).length; if (k < 2) continue;
        const start = r + (two2 ? 2 : 1), after = rows.slice(start, start + 6), data = after.some((x) => (x || []).some(moneyish)); let p = k * 2 + (data ? 3 : 0) - need(kind, map).length * 2 - r * 0.01 - (two2 ? 0.5 : 0); if (a.some((c) => moneyish(c))) p -= 4;
        if (!best || p > best.p) best = { p, header: r, start, map, cells };
      }
    }
    if (!best || best.p < 4) { const map = guessByContent(kind, rows, 0, {}); best = { header: -1, start: 0, map, cells: [] }; } else guessByContent(kind, rows, best.start, best.map);
    return finish(rows, kind, best);
  }
  function finish(rows, kind, b) { const width = Math.max(0, ...rows.slice(b.start, b.start + 200).map((r) => r.length), b.cells.length); return { kind, header: b.header, start: b.start, map: b.map, width, names: Array.from({ length: width }, (_, i) => cell(b.cells, i).replace(/\s+/g, ' ').trim()), missing: need(kind, b.map), key: layoutKey(kind, b.cells, width) }; }
  /** Người dùng chỉ dòng tiêu đề khác thì đoán lại từ dòng đó. */
  function detectAt(rows, kind, header) { if (header < 0) return finish(rows, kind, { header: -1, start: 0, cells: [], map: guessByContent(kind, rows, 0, {}) }); const cells = rows[header] || [], start = header + 1; return finish(rows, kind, { header, start, cells, map: guessByContent(kind, rows, start, assignRoles(kind, cells)) }); }
  const layoutKey = (kind, cells, width) => kind + '|' + (cells.length ? cells.map(label).join('|') : 'khong-tieu-de:' + width);

  /* ---------- Đọc dòng ---------- */
  const FOOT = /^(tong|cong|so du|total|sum|phat sinh trong|doanh so|opening|closing|ghi chu|luu y|trang|page)\b/;
  const isIn = (s) => /^(c|cr|co|ghi co|\+|credit|tien vao|in|nhan|nhan tien)$/.test(label(s)) || String(s).trim() === '+', isOut = (s) => /^(d|dr|no|ghi no|-|debit|tien ra|out|chuyen|chuyen tien di)$/.test(label(s)) || String(s).trim() === '-';
  /** -> {items:[{id,row,d,time,in,out,text,ref}], skipped:[{row,why,text}], total, footer, unsigned} */
  function readStatement(rows, det, map) {
    const m = map || det.map, items = [], skipped = [], order = dateOrder(rows.slice(det.start).map((r) => cell(r, m.date))); let last = null, foot = null, sawNeg = false, signed = m.sign != null, prevD = null;
    const twoCols = m.credit != null;
    for (let i = det.start; i < rows.length; i++) {
      const r = rows[i] || [], filled = r.filter((c) => String(c == null ? '' : c).trim()); if (!filled.length) continue;
      const text = cell(r, m.desc).replace(/\s+/g, ' ').trim(), skip = (why) => skipped.push({ row: i + 1, why, text: filled.join(' | ').replace(/\s+/g, ' ').slice(0, 140) });
      const footy = filled.slice(0, 2).some((c) => FOOT.test(label(c))) && !parseDate(cell(r, m.date), order);
      let inn = 0, out = 0; if (twoCols) { inn = Math.abs(parseMoney(cell(r, m.credit)) || 0); out = Math.abs(parseMoney(cell(r, m.debit)) || 0); } else { const v = parseMoney(cell(r, m.amount)), sg = cell(r, m.sign); if (v != null) { if (v < 0) { out = -v; sawNeg = true; } else if (m.sign != null && isOut(sg)) out = v; else inn = v; if (/^\s*\+/.test(cell(r, m.amount))) signed = true; } }
      if (footy) { if (inn && (!foot || inn > foot)) foot = inn; skip('dòng tổng hoặc ghi chú'); last = null; continue; }
      const dt = parseDate(cell(r, m.date), order);
      if (!inn && !out) {
        if (last && text && filled.length === 1 && filled[0].replace(/\s+/g, ' ').trim() === text) { last.text = (last.text + ' ' + text).trim(); last.who || (last.own = last.text.length); continue; } // nội dung bị ngắt xuống dòng
        skip(dt ? 'không có số tiền' : 'không phải giao dịch'); continue;
      }
      if (m.date != null && !dt && (cell(r, m.date).trim() || prevD == null || !text)) { skip('không đọc được ngày'); last = null; continue; }
      const who = cell(r, m.who).replace(/\s+/g, ' ').trim(), d = dt ? dt.d : m.date != null ? prevD : null; if (dt) prevD = dt.d;
      last = { id: 't' + items.length, row: i + 1, d, time: dt ? dt.time : '', in: inn, out, text: who ? (text ? text + ' · ' : '') + who : text, own: text.length, ref: cell(r, m.ref).trim() }; if (who) last.who = true; items.push(last);
    }
    items.forEach((x) => delete x.who); const total = items.reduce((a, x) => a + x.in, 0);
    return { items, skipped, total, out: items.reduce((a, x) => a + x.out, 0), footer: foot == null ? null : { value: foot, ok: foot === total }, unsigned: !twoCols && !sawNeg && !signed && items.length > 0 };
  }
  /** -> {items:[{id,row,code,amount,name,phone,d}], skipped, total, dupCodes} */
  function readOrders(rows, det, map) {
    const m = map || det.map, items = [], skipped = [], order = dateOrder(rows.slice(det.start).map((r) => cell(r, m.date))), seen = new Map();
    for (let i = det.start; i < rows.length; i++) {
      const r = rows[i] || [], filled = r.filter((c) => String(c == null ? '' : c).trim()); if (!filled.length) continue; const skip = (why) => skipped.push({ row: i + 1, why, text: filled.join(' | ').replace(/\s+/g, ' ').slice(0, 140) });
      const code = cell(r, m.code).trim(), name = cell(r, m.name).replace(/\s+/g, ' ').trim(), amount = parseMoney(cell(r, m.amount)), dt = parseDate(cell(r, m.date), order), phone = parsePhone(cell(r, m.phone));
      if (FOOT.test(label(filled[0])) && !(code && /\d/.test(code))) { skip('dòng tổng hoặc ghi chú'); continue; } if (!code && !name && !phone) { skip('không có mã, tên hay số điện thoại'); continue; } if (amount == null || amount <= 0) { skip(amount === 0 ? 'đơn 0 đ' : 'không đọc được số tiền'); continue; }
      const k = squeeze(code); if (k) seen.set(k, (seen.get(k) || 0) + 1); items.push({ id: 'o' + items.length, row: i + 1, code, amount, name, phone, d: dt ? dt.d : null });
    }
    return { items, skipped, total: items.reduce((a, x) => a + x.amount, 0), dupCodes: [...seen.values()].filter((n) => n > 1).length };
  }

  /* ---------- Bằng chứng ---------- */
  const NOT_NAME = new Set('ANH CHI EM TIEN HANG NGAN CHUYEN DON TOAN THANH KHOAN TU MUA DAT COC BAN CHU HANG TT CK CO CAM ON KHACH SHOP'.split(' '));
  const NOT_PAIR = new Set(['THANH TOAN', 'DON HANG', 'NGAN HANG', 'CHUYEN KHOAN', 'CHUYEN TIEN', 'MUA HANG', 'DAT HANG', 'TIEN HANG', 'DAT COC', 'CAM ON']);
  const HONOR = new Set('ANH CHI EM CO CHU BAC SHOP MS MR A C KHACH'.split(' '));
  function nameParts(name) { let t = fold(name).replace(/[^A-Z ]+/g, ' ').split(' ').filter(Boolean); while (t.length > 1 && HONOR.has(t[0])) t = t.slice(1); return t; }
  const KEYWORD = /(?:^|[^A-Z])(?:DON|DON HANG|MA|MA DON|MA DH|DH|HD|ORDER|BILL|HOA DON)[ .:#-]*$/;
  const NEXT_BANK = /^[ .\-_]*(?:CT\b|FT|TRACE|GD |\d{6,}|$)/;
  function buildIndex(orders) {
    const X = { code: new Map(), lens: new Set(), digits: new Map(), cut: new Map(), phone: new Map(), full: new Map(), pair: new Map(), amount: new Map(), glued: new Map(), given: new Map(), info: [] }, add = (m, k, i) => { const a = m.get(k); if (a) a.push(i); else m.set(k, [i]); };
    orders.forEach((o, i) => {
      const n = squeeze(o.code), name = nameParts(o.name), inf = { n, name, letters: (/^[A-Z]*/.exec(n) || [''])[0], ok: /\d/.test(n) ? n.length >= 3 : n.length >= 5, one: /^[A-Z]+\d{3,}$/.test(n) }; X.info.push(inf);
      if (inf.ok) { add(X.code, n, i); X.lens.add(n.length); if (inf.one) add(X.digits, n.slice(inf.letters.length), i); for (const c of [1, 2]) { const p = n.slice(0, -c); if (p.length >= 4 && (p.match(/\d/g) || []).length >= 2 && /^[A-Z]/.test(p)) add(X.cut, p, i); } }
      if (o.phone) add(X.phone, o.phone, i); if (name.length >= 2) add(X.full, name.join(' '), i); if (name.length >= 3) add(X.pair, name.slice(-2).join(' '), i); add(X.amount, o.amount, i);
      if (name.length >= 3) add(X.glued, name.join(''), i); const last = name[name.length - 1]; if (last && last.length > 1 && !NOT_NAME.has(last)) add(X.given, o.amount + '|' + last, i);
    });
    X.lenList = [...X.lens].sort((a, b) => b - a); X.gluedLens = [...new Set([...X.glued.keys()].map((k) => k.length))]; return X;
  }
  // Mã đơn trong nội dung. g: 3 rõ ràng, 2 chưa trọn, 1 yếu.
  function codeHits(t, X) {
    const { f, at, sq, sqf } = t.ix, hits = [], own = t.own == null ? t.text.length : t.own, raw = (a, b) => [at[a], t.ix.end(b)];
    for (let i = 0; i < sq.length; i++) for (const L of X.lenList) {
      if (i + L > sq.length) continue; const s = sq.substr(i, L), os = X.code.get(s); if (!os) continue;
      const a = sqf[i], b = sqf[i + L - 1], prev = f[a - 1], next = f[b + 1], inf = X.info[os[0]]; if (at[a] < own && at[b] >= own) continue; // không ghép qua ranh giới nội dung và tên
      if (isDigit(s[0]) && isAl(prev) && isDigit(prev)) continue; if (isDigit(s[L - 1]) && isAl(next) && isDigit(next)) continue; if (!isDigit(s[L - 1]) && isAl(next)) continue;
      let g = 3, split = false, wide = false; for (let k = 1; k < L; k++) { const gap = sqf[i + k] - sqf[i + k - 1] - 1; if (gap > 3) wide = true; if (gap && isDigit(s[k]) && isDigit(s[k - 1])) split = true; if (gap && isAlpha(s[k]) && isAlpha(s[k - 1])) split = true; } if (wide) continue;
      const own2 = split && /[^A-Z0-9]/.test(fold(X.raw[os[0]].code).replace(/^[A-Z]+[^A-Z0-9]+/, '')); if (own2) split = false; // mã vốn có dấu gạch ở giữa
      if (split && /^[ .-]{1,2}\d/.test(f.slice(b + 1, b + 4))) g = 2;
      if (!inf.letters) { if (isAl(prev) || isAl(next) || split) g = 1; else if (L < 5 && !KEYWORD.test(f.slice(0, a))) g = 2; if (L < 4) g = Math.min(g, 2); }
      else { if (isAlpha(prev) && (inf.letters.length < 2 || L < 5)) g = 2; if (L < 4 && (inf.letters.length < 2 || split || isAl(prev) || isAl(next))) g = 2; }
      hits.push({ os, a, b, g, split, len: L, how: split ? 'split' : 'code', at: raw(a, b), end: NEXT_BANK.test(f.slice(b + 1, at.length)) || at[b] >= own - 1 });
    }
    // Mã này nằm trong mã kia: giữ mã dài viết liền; nếu mã dài bị viết rời thì không dám chắc cái nào.
    const drop = new Set(); for (const x of hits) for (const y of hits) if (x !== y && !drop.has(y) && x.a >= y.a && x.b <= y.b && x.len < y.len) { if (!y.split) drop.add(x); else { x.g = Math.min(x.g, 2); y.g = Math.min(y.g, 2); } }
    const res = hits.filter((h) => !drop.has(h)), busy = (a, b) => res.some((h) => a <= h.b && b >= h.a), strong = res.some((h) => h.g >= 3);
    const re = /[A-Z0-9]+/g; let m;
    while ((m = re.exec(f))) {
      const w = m[0], a = m.index, b = a + w.length - 1; if (busy(a, b)) continue; const dm = /^([A-Z]*)(\d{3,})([A-Z]*)$/.exec(w);
      if (dm && X.digits.has(dm[2])) { let os = X.digits.get(dm[2]); if (dm[1]) os = os.filter((o) => X.info[o].letters.endsWith(dm[1]) || KEYWORD.test(dm[1])); if (os.length && !dm[3]) { const kw = KEYWORD.test(f.slice(0, a + dm[1].length)); res.push({ os, a, b, g: os.length > 1 ? 1 : kw && dm[2].length >= 4 && !strong ? 3 : 2, len: dm[2].length, how: 'digits', at: raw(a, b), kw }); continue; } }
      if (!strong && w.length >= 4 && X.cut.has(w)) res.push({ os: X.cut.get(w), a, b, g: 1, len: w.length, how: 'cut', at: raw(a, b) });
    }
    return res;
  }
  const PHONE = /(?:\+?84|0)(?:[ .-]?\d){9}(?!\d)/g;
  function phoneHits(t, X) { const out = [], f = t.ix.f; let m; PHONE.lastIndex = 0; while ((m = PHONE.exec(f))) { if (m.index && isDigit(f[m.index - 1])) { PHONE.lastIndex = m.index + 1; continue; } const p = parsePhone(m[0]); if (p && X.phone.has(p)) out.push({ os: X.phone.get(p), at: [t.ix.at[m.index], t.ix.end(m.index + m[0].length - 1)], phone: p }); } return out; }
  function words(t) { const w = [], re = /[A-Z]+/g; let m; while ((m = re.exec(t.ix.f))) w.push({ s: m[0], a: m.index, b: m.index + m[0].length - 1 }); return w; }
  function nameHits(t, X) {
    const w = t.w, out = [], raw = (a, b) => [t.ix.at[a], t.ix.end(b)];
    for (let i = 0; i < w.length; i++) { let s = w[i].s; for (let n = 1; n < 6 && i + n < w.length; n++) { s += ' ' + w[i + n].s; const at = raw(w[i].a, w[i + n].b), full = X.full.get(s); if (full && !NOT_PAIR.has(s)) out.push({ os: full, g: n >= 2 ? 3 : 2, at }); if (n === 1 && !NOT_PAIR.has(s) && X.pair.has(s)) out.push({ os: X.pair.get(s), g: 1.5, at }); } }
    return out;
  }
  // Tên viết liền (NGUYENTHIAN) và tên gọi (anh Minh): chỉ dùng khi số tiền đã bằng nhau.
  function lateNames(t, X, orders) {
    const out = [], raw = (a, b) => [t.ix.at[a], t.ix.end(b)];
    for (const w of t.w) { (X.given.get(t.in + '|' + w.s) || []).forEach((o) => out.push({ o, g: 1, at: raw(w.a, w.b) })); if (w.s.length >= 8) for (const L of X.gluedLens) for (let i = 0; i + L <= w.s.length; i++) { const l = X.glued.get(w.s.substr(i, L)); if (l) l.forEach((o) => { if (orders[o].amount === t.in) out.push({ o, g: 3, at: raw(w.a + i, w.a + i + L - 1) }); }); } }
    return out;
  }

  /* ---------- Ghép ---------- */
  // Ghép cặp có tổng điểm lớn nhất (Hungarian), dùng cho từng cụm nhỏ.
  function bestAssign(w) {
    const n = w.length, m = w[0].length, INF = 1e15, u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), p = Array(m + 1).fill(0), way = Array(m + 1).fill(0);
    for (let i = 1; i <= n; i++) { p[0] = i; let j0 = 0; const minv = Array(m + 1).fill(INF), used = Array(m + 1).fill(false);
      do { used[j0] = true; const i0 = p[j0]; let d = INF, j1 = 0; for (let j = 1; j <= m; j++) if (!used[j]) { const c = -w[i0 - 1][j - 1] - u[i0] - v[j]; if (c < minv[j]) { minv[j] = c; way[j] = j0; } if (minv[j] < d) { d = minv[j]; j1 = j; } } for (let j = 0; j <= m; j++) if (used[j]) { u[p[j]] += d; v[j] -= d; } else minv[j] -= d; j0 = j1; } while (p[j0] !== 0);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0); }
    const r = Array(n).fill(-1); for (let j = 1; j <= m; j++) if (p[j]) r[p[j] - 1] = j - 1; return r;
  }
  const sum = (a, f) => a.reduce((s, x) => s + f(x), 0), days = (n) => (n === 0 ? 'cùng ngày' : n > 0 ? `sau khi đặt ${n} ngày` : `trước khi đặt ${-n} ngày`);
  /** Máy phát từng bước để giao diện chia nhỏ công việc: yield số từ 0 tới 1, return kết quả. */
  function* matchSteps(tx, orders) {
    const X = buildIndex(orders); X.raw = orders; const T = tx.map((t, i) => ({ i, id: t.id, in: t.in, out: t.out, d: t.d, text: t.text, own: t.own, src: t })), O = orders, groups = [], tDone = new Uint8Array(T.length), oDone = new Uint8Array(O.length), notes = {}, onotes = {};
    yield 0.05; let tick = 0;
    const seen = new Map();
    for (const t of T) {
      t.ix = index(t.text); t.w = words(t); t.codes = codeHits(t, X);
      if (t.in > 0) { t.phones = phoneHits(t, X); t.names = nameHits(t, X); const k = [t.d, t.src.time, t.in, t.src.ref, t.ix.f].join('|'); if ((t.src.ref || t.src.time) && seen.has(k)) t.twin = seen.get(k); else seen.set(k, t); }
      if (t.i % 100 === 99) yield 0.05 + 0.55 * (t.i / T.length);
    }
    // ev: bằng chứng của từng cặp (khoản, đơn)
    const evidence = (t) => {
      if (t.ev) return t.ev; const ev = t.ev = new Map(), get = (o) => { let e = ev.get(o); if (!e) ev.set(o, (e = { o, code: 0, name: 0, phone: false, at: [], eq: O[o].amount === t.in })); return e; };
      for (const h of t.codes) for (const o of h.os) { const e = get(o); if (h.g > e.code) { e.code = h.g; e.hit = h; } e.at.push(h.at); } for (const h of t.phones) for (const o of h.os) { const e = get(o); e.phone = true; e.at.push(h.at); }
      for (const h of t.names) for (const o of h.os) { const e = get(o); if (h.g > e.name) { e.name = h.g; e.nameAt = h.at; } }
      for (const h of lateNames(t, X, O)) { const e = get(h.o); if (h.g > e.name) { e.name = h.g; e.nameAt = h.at; } }
      for (const e of ev.values()) { if (e.nameAt) e.at.push(e.nameAt); e.dd = t.d != null && O[e.o].d != null ? t.d - O[e.o].d : null; e.s = (e.code >= 3 ? 100 : e.code >= 2 ? 60 : e.code ? 30 : 0) + (e.phone ? 90 : 0) + (e.name >= 3 ? 50 : e.name >= 2 ? 35 : e.name > 1 ? 22 : e.name ? 12 : 0) + (e.eq ? 40 : 0) + dateScore(e.dd); }
      return ev;
    };
    const dateScore = (dd) => (dd == null ? 0 : dd < -1 ? -15 : dd > 45 ? -10 : Math.max(0, 10 - Math.abs(dd))), dateOk = (t, o) => t.d == null || O[o].d == null || (t.d - O[o].d >= -3 && t.d - O[o].d <= 60);
    const codeOf = (o) => O[o].code || O[o].name || O[o].phone, cite = (t, e) => { const h = e.hit, q = h ? t.text.slice(h.at[0], h.at[1]) : ''; return h.how === 'split' ? `mã ${O[e.o].code} viết rời “${q}”` : h.how === 'digits' ? `số ${q} của mã ${O[e.o].code}` : h.how === 'cut' ? `“${q}”, có vẻ là mã ${O[e.o].code} bị cắt` : `mã ${O[e.o].code}`; };
    const when = (t, o) => (t.d != null && O[o].d != null ? `, chuyển ${days(t.d - O[o].d)}` : '');
    const push = (g) => { g.t.forEach((t) => { tDone[t] = 1; }); g.o.forEach((o) => { oDone[o] = 1; }); const marks = {}; g.t.forEach((ti) => { const t = T[ti], ev = evidence(t), l = []; const from = g.o.length ? g.o : (g.cands || []).map((c) => c.o); from.forEach((o) => { const e = ev.get(o); if (e) l.push(...e.at); }); marks[t.id] = tidy(l); }); groups.push(Object.assign({ cands: [], more: 0 }, g, { marks })); };
    const why = (t, o) => { const e = evidence(t).get(o), p = []; if (e) { if (e.code) p.push(e.hit.how === 'cut' ? 'mã bị cắt gần giống' : e.code >= 3 ? 'có mã' : 'có số giống mã'); if (e.phone) p.push('đúng số điện thoại'); if (e.name >= 2) p.push('đúng tên'); else if (e.name) p.push('tên gần giống'); } const df = t.in - O[o].amount; p.push(df === 0 ? 'đúng tiền' : df < 0 ? `thiếu ${vnd(-df)}` : `thừa ${vnd(df)}`); if (t.d != null && O[o].d != null) p.push(days(t.d - O[o].d)); return p.join(', '); };
    const cands = (t, list) => list.slice(0, 4).map((o) => ({ o, why: why(t, o) }));

    // Bước 1: mã đơn rõ ràng.
    const strong = T.map((t) => { if (t.in <= 0) return []; const s = new Set(); t.codes.forEach((h) => { if (h.g >= 3) h.os.forEach((o) => s.add(o)); }); return [...s].sort((a, b) => a - b); }), claim = new Map(); T.forEach((t, i) => { if (!t.twin) strong[i].forEach((o) => { const a = claim.get(o); if (a) a.push(i); else claim.set(o, [i]); }); });
    const dupCode = (o) => (X.code.get(X.info[o].n) || []).length > 1;
    // Lý do để không tin tuyệt đối dù mã đã rõ.
    const doubt = (t, o) => {
      const e = evidence(t).get(o), h = e.hit; if (dupCode(o)) return `mã ${O[o].code} xuất hiện nhiều dòng trong danh sách đơn`; if (!dateOk(t, o)) return `ngày chuyển lệch xa ngày đặt (${days(t.d - O[o].d)})`;
      if (h.end && !h.split && h.how === 'code') { const more = (X.cut.get(X.info[o].n) || []).filter((x) => O[x].amount === O[o].amount); if (more.length) return `mã nằm cuối nội dung, có thể là ${O[more[0]].code} bị cắt`; }
      if (!e.phone && e.name < 2) for (const x of evidence(t).values()) if (x.o !== o && x.eq && (x.phone || x.name >= 3) && !strong[t.i].includes(x.o)) return `${x.phone ? 'số điện thoại' : 'tên người chuyển'} lại giống đơn ${codeOf(x.o)}, cũng ${vnd(t.in)}`; return '';
    };
    // 1a. Một khoản trả nhiều đơn.
    for (const t of T) {
      const S = strong[t.i]; if (++tick % 100 === 0) yield 0.62; if (t.in <= 0 || t.twin || tDone[t.i]) continue; let set = S;
      if (S.length === 1 && O[S[0]].amount < t.in) { const extra = new Set(); t.codes.forEach((h) => { if (h.how === 'digits' && h.os.length === 1) extra.add(h.os[0]); }); if (extra.size) set = [...new Set([...S, ...extra])].sort((a, b) => a - b); if (sum(set, (o) => O[o].amount) !== t.in) set = S; }
      if (set.length < 2) continue; const tot = sum(set, (o) => O[o].amount), list = set.map((o) => O[o].code).join(', '); if (set.some((o) => oDone[o])) continue;
      if (tot === t.in) { const shared = set.some((o) => (claim.get(o) || []).some((x) => x !== t.i)), bad = shared ? 'có khoản khác cũng ghi một trong các mã này' : set.some(dupCode) ? 'mã bị trùng dòng trong danh sách đơn' : set.map((o) => (dateOk(t, o) ? '' : 'ngày chuyển lệch xa ngày đặt')).find(Boolean) || ''; push({ t: [t.i], o: set, level: bad ? 'check' : 'sure', kind: 'multi', short: `Một lần trả ${set.length} đơn`, reason: `Nội dung có ${set.length} mã ${list}, cộng lại đúng ${vnd(tot)}${bad ? '. Cần xem vì ' + bad : ''}.` }); }
      else { const eq = set.filter((o) => O[o].amount === t.in); push({ t: [t.i], o: [], level: 'check', kind: 'ambiguous', short: set.some(dupCode) ? 'Mã này có ở nhiều dòng đơn' : `Có ${set.length} mã, tiền không khớp`, reason: `Nội dung có ${set.length} mã ${list}, cộng lại ${vnd(tot)} nhưng tiền vào là ${vnd(t.in)}${eq.length === 1 ? `, chỉ bằng đơn ${O[eq[0]].code}` : ''}.`, cands: cands(t, set), more: Math.max(0, set.length - 4) }); }
    }
    yield 0.65;
    // 1b. Một hoặc nhiều khoản cho một đơn.
    for (const o of [...claim.keys()].sort((a, b) => a - b)) {
      if (++tick % 100 === 0) yield 0.68; const L = claim.get(o).filter((i) => !tDone[i] && strong[i].length === 1).sort((a, b) => (T[a].d || 0) - (T[b].d || 0) || (T[a].src.time < T[b].src.time ? -1 : T[a].src.time > T[b].src.time ? 1 : a - b)); if (!L.length) continue; const ord = O[o];
      if (oDone[o]) { L.forEach((i) => extraPay(T[i], o)); continue; }
      const eq = L.filter((i) => T[i].in === ord.amount), tot = sum(L, (i) => T[i].in);
      if (eq.length) {
        const sup = eq.filter((i) => { const e = evidence(T[i]).get(o); return e.phone || e.name >= 2; }), pick = sup.length ? sup[0] : eq[0], t = T[pick], e = evidence(t).get(o); let bad = doubt(t, o); if (!bad && eq.length > 1 && !sup.length) bad = `có ${eq.length} khoản cùng ghi mã này và cùng số tiền`;
        push({ t: [pick], o: [o], level: bad ? 'check' : 'sure', kind: 'exact', short: bad ? `Đúng mã, đúng tiền, còn nghi` : e.hit.how === 'split' ? 'Mã viết rời, đúng tiền' : e.hit.how === 'digits' ? `Có số ${t.text.slice(...e.hit.at)}, đúng tiền` : `Đúng mã, đúng tiền`, reason: `Nội dung có ${cite(t, e)}, đúng ${vnd(ord.amount)}${when(t, o)}${bad ? '. Cần xem vì ' + bad : ''}.` });
        L.filter((i) => i !== pick).forEach((i) => extraPay(T[i], o)); continue;
      }
      const first = T[L[0]], bad = L.map((i) => doubt(T[i], o)).find(Boolean) || '';
      if (L.length > 1 && tot === ord.amount) { push({ t: L, o: [o], level: bad ? 'check' : 'sure', kind: 'split', short: `${L.length} lần chuyển, đủ tiền`, reason: `${L.length} khoản cùng ghi mã ${ord.code}: ${L.map((i) => vnd(T[i].in)).join(' + ')} = ${vnd(ord.amount)}${bad ? '. Cần xem vì ' + bad : ''}.` }); continue; }
      const df = tot - ord.amount, coc = L.some((i) => /\bCOC\b/.test(T[i].ix.f));
      push({ t: L, o: [o], level: 'check', kind: df < 0 ? 'under' : 'over', short: df < 0 ? `${coc ? 'Mới cọc, thiếu' : 'Thiếu'} ${vnd(-df)}` : `Thừa ${vnd(df)}`, reason: `Nội dung có ${cite(first, evidence(first).get(o))}, nhưng ${L.length > 1 ? `${L.length} khoản cộng lại` : 'tiền vào'} ${vnd(tot)}, ${df < 0 ? 'thiếu' : 'thừa'} ${vnd(Math.abs(df))} so với đơn${bad ? '. Thêm nữa, ' + bad : ''}.` });
    }
    function extraPay(t, o) { push({ t: [t.i], o: [], level: 'check', kind: 'dup', short: 'Có thể chuyển trùng', reason: `Nội dung có mã ${O[o].code} nhưng đơn này đã có khoản khác được ghép. Có thể khách chuyển hai lần hoặc ghi nhầm mã.`, cands: cands(t, [o]) }); }
    for (const t of T) if (t.in > 0 && t.twin && !tDone[t.i]) push({ t: [t.i], o: [], level: 'check', kind: 'twin', short: 'Dòng sao kê bị lặp', reason: `Dòng này giống hệt dòng ${t.twin.src.row} trong file sao kê (cùng ngày giờ, số tiền, nội dung). Có thể file bị ghép trùng.` });
    yield 0.72;

    // Bước 2: số điện thoại kèm đúng tiền, và chỉ có đúng một đơn như vậy.
    const open = (o) => !oDone[o], rest = () => T.filter((t) => t.in > 0 && !tDone[t.i]), eqEdges = (t) => [...evidence(t).values()].filter((e) => e.eq && open(e.o)).sort((a, b) => b.s - a.s || a.o - b.o);
    const byPhone = new Map(); for (const t of rest()) { if (++tick % 100 === 0) yield 0.74; const l = eqEdges(t).filter((e) => e.phone); if (l.length === 1) { const a = byPhone.get(l[0].o); if (a) a.push(t); else byPhone.set(l[0].o, [t]); } }
    for (const [o, l] of [...byPhone].sort((a, b) => a[0] - b[0])) if (l.length === 1) { const t = l[0], rival = eqEdges(t).some((e) => e.o !== o && (e.code >= 2 || e.name >= 3)), wrong = strong[t.i].length > 0; if (!rival && !wrong && dateOk(t, o)) push({ t: [t.i], o: [o], level: 'sure', kind: 'phone', short: 'Đúng số điện thoại và tiền', reason: `Nội dung có số ${O[o].phone} của khách đặt đơn ${codeOf(o)}, đúng ${vnd(O[o].amount)}${when(t, o)}, không đơn nào khác giống vậy.` }); }
    yield 0.76;

    // Bước 3: ghép toàn cục phần còn lại có cùng số tiền và có ít nhất một dấu hiệu.
    let R = rest(); const parent = new Map(), find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; }, edges = [];
    for (let k = 0; k < R.length; k++) { const t = R[k]; for (const e of eqEdges(t).slice(0, 40)) { edges.push({ t: t.i, o: e.o, s: e.s, e }); for (const x of ['t' + t.i, 'o' + e.o]) if (!parent.has(x)) parent.set(x, x); const a = find('t' + t.i), b = find('o' + e.o); if (a !== b) parent.set(a, b); } if (k % 100 === 99) yield 0.76 + 0.1 * (k / R.length); }
    const comp = new Map(), byT = new Map(), byO = new Map(); edges.forEach((e) => { const r = find('t' + e.t); (comp.get(r) || comp.set(r, []).get(r)).push(e); (byT.get(e.t) || byT.set(e.t, []).get(e.t)).push(e); (byO.get(e.o) || byO.set(e.o, []).get(e.o)).push(e); });
    const pick = []; let done = 0;
    for (const es of comp.values()) {
      const ts = [...new Set(es.map((e) => e.t))].sort((a, b) => a - b), os = [...new Set(es.map((e) => e.o))].sort((a, b) => a - b);
      if (ts.length <= 80 && os.length <= 160) { const flipIt = ts.length > os.length, A = flipIt ? os : ts, B = flipIt ? ts : os, ai = new Map(A.map((x, i) => [x, i])), bi = new Map(B.map((x, i) => [x, i])), w = A.map(() => Array(B.length).fill(0)), em = new Map(); es.forEach((e) => { const a = ai.get(flipIt ? e.o : e.t), b = bi.get(flipIt ? e.t : e.o); w[a][b] = Math.max(1, e.s); em.set(a + '|' + b, e); }); bestAssign(w).forEach((b, a) => { const e = em.get(a + '|' + b); if (e) pick.push(e); }); }
      else { const ut = new Set(), uo = new Set(); es.sort((a, b) => b.s - a.s || a.t - b.t || a.o - b.o).forEach((e) => { if (!ut.has(e.t) && !uo.has(e.o)) { ut.add(e.t); uo.add(e.o); pick.push(e); } }); }
      if (++done % 200 === 0) yield 0.87;
    }
    pick.sort((a, b) => b.s - a.s || a.t - b.t || a.o - b.o);
    for (const p of pick) { if (++tick % 100 === 0) yield 0.89; const e = p.e, clear = e.code >= 2 || e.phone || e.name >= 2; if (!clear) continue; const other = Math.max(0, ...byT.get(p.t).filter((x) => x !== p).map((x) => x.s), ...byO.get(p.o).filter((x) => x !== p).map((x) => x.s)); if (p.s - other < 15) continue; const t = T[p.t], bits = []; if (e.code) bits.push(cite(t, e)); if (e.phone) bits.push(`số điện thoại ${O[p.o].phone}`); if (e.name >= 2) bits.push(`tên ${O[p.o].name}`);
      push({ t: [p.t], o: [p.o], level: 'check', kind: 'likely', short: e.code >= 2 ? 'Gần đúng mã, đúng tiền' : 'Đúng tên, đúng tiền', reason: `Nội dung có ${bits.join(' và ')}, đúng ${vnd(t.in)}${when(t, p.o)}. ${e.code >= 2 ? 'Mã chưa trọn' : 'Không có mã đơn'} nên cần bạn xác nhận.` }); }
    yield 0.9;

    // Bước 4: đúng người nhưng lệch tiền: trả gộp, trả làm nhiều lần, thiếu hoặc thừa.
    const solo = new Map(); R = rest();
    for (const t of R) {
      if (++tick % 100 === 0) yield 0.92; const eq = eqEdges(t); if (eq.some((e) => e.name >= 1.5 || e.code >= 2 || e.phone)) continue; const own = [...evidence(t).values()].filter((e) => open(e.o) && !e.eq && (e.phone || e.name >= 3 || e.code >= 3)).sort((a, b) => a.o - b.o); if (!own.length) continue;
      if (own.length > 1 && own.length <= 10) { const sets = []; for (let k = 1; k < 1 << own.length && sets.length < 2; k++) { let s = 0, n = 0; own.forEach((e, i) => { if (k & (1 << i)) { s += O[e.o].amount; n++; } }); if (n > 1 && s === t.in) sets.push(own.filter((_, i) => k & (1 << i)).map((e) => e.o)); } if (sets.length === 1) { push({ t: [t.i], o: sets[0], level: 'check', kind: 'multi', short: `Có thể trả gộp ${sets[0].length} đơn`, reason: `${O[sets[0][0]].name || O[sets[0][0]].phone} có ${sets[0].length} đơn cộng lại đúng ${vnd(t.in)}. Nội dung không ghi mã nên cần bạn xác nhận.` }); continue; } }
      if (own.length === 1) { const a = solo.get(own[0].o); if (a) a.push(t); else solo.set(own[0].o, [t]); } else push({ t: [t.i], o: [], level: 'check', kind: 'ambiguous', short: `Khách này có ${own.length} đơn, lệch tiền`, reason: `Nội dung giống ${O[own[0].o].name || 'một khách'} có ${own.length} đơn, nhưng không đơn nào đúng ${vnd(t.in)}.`, cands: cands(t, own.map((e) => e.o)), more: Math.max(0, own.length - 4) });
    }
    for (const [o, l] of [...solo].sort((a, b) => a[0] - b[0])) { if (oDone[o]) continue; const tot = sum(l, (t) => t.in), df = tot - O[o].amount, by = evidence(l[0]).get(o).phone ? 'số điện thoại' : 'tên'; if (df !== 0 && (tot < O[o].amount * 0.1 || tot > O[o].amount * 3)) { l.forEach((t) => push({ t: [t.i], o: [], level: 'check', kind: 'ambiguous', short: 'Đúng người, tiền lệch nhiều', reason: `Nội dung giống khách của đơn ${codeOf(o)} nhưng số tiền chênh quá xa.`, cands: cands(t, [o]) })); continue; }
      push({ t: l.map((t) => t.i), o: [o], level: 'check', kind: df === 0 ? 'split' : df < 0 ? 'under' : 'over', short: df === 0 ? `${l.length} lần chuyển, đủ tiền` : df < 0 ? `Đúng ${by}, thiếu ${vnd(-df)}` : `Đúng ${by}, thừa ${vnd(df)}`, reason: `Nội dung có ${by} của khách đặt đơn ${codeOf(o)}, ${l.length > 1 ? `${l.length} khoản cộng lại` : 'tiền vào'} ${vnd(tot)}, ${df === 0 ? 'vừa đủ đơn' : `${df < 0 ? 'thiếu' : 'thừa'} ${vnd(Math.abs(df))}`}. Không có mã đơn nên cần bạn xác nhận.` }); }
    // Phần còn lại của đơn đã cọc.
    const short = new Map(); groups.forEach((g) => { if (g.kind === 'under' && g.o.length === 1) { const left = O[g.o[0]].amount - sum(g.t, (i) => T[i].in); (short.get(left) || short.set(left, []).get(left)).push(g); } });
    for (const t of rest()) { const l = (short.get(t.in) || []).filter((g) => { const e = evidence(t).get(g.o[0]); return g.kind === 'under' && e && (e.phone || e.name >= 1.5 || e.code >= 1); }); if (l.length !== 1) continue; const g = l[0], o = g.o[0], e = evidence(t).get(o); tDone[t.i] = 1; g.t.push(t.i); g.marks[t.id] = tidy(e.at); g.kind = 'split'; g.short = `${g.t.length} lần chuyển, đủ tiền`; g.reason = `${g.t.map((i) => vnd(T[i].in)).join(' + ')} = ${vnd(O[o].amount)}. Khoản sau không ghi rõ mã ${O[o].code} nhưng đúng khách và đúng phần còn thiếu.`; }
    yield 0.94;

    // Bước 5: nhiều đơn giống nhau, hoặc chỉ trùng số tiền: liệt kê, không tự chọn.
    for (const t of rest()) {
      if (++tick % 100 === 0) yield 0.96; const e = eqEdges(t), near = e.length ? e.map((x) => x.o) : (X.amount.get(t.in) || []).filter((o) => open(o) && (t.d == null || O[o].d == null || (t.d - O[o].d >= -2 && t.d - O[o].d <= 30))).sort((a, b) => (t.d == null ? 0 : Math.abs(t.d - (O[a].d == null ? t.d : O[a].d)) - Math.abs(t.d - (O[b].d == null ? t.d : O[b].d))) || a - b);
      if (!near.length) { if (t.phones.length || t.names.some((h) => h.g >= 3) || strong[t.i].length) notes[t.id] = 'Có vẻ của khách quen nhưng không còn đơn nào phù hợp.'; else notes[t.id] = 'Không có đơn nào cùng số tiền, mã, tên hay số điện thoại.'; continue; }
      if (!e.length && near.length > 12) { notes[t.id] = `Có ${near.length} đơn cùng ${vnd(t.in)}, nội dung không có gì để phân biệt.`; continue; }
      push({ t: [t.i], o: [], level: 'check', kind: e.length ? 'ambiguous' : 'amount', short: e.length ? (near.length > 1 ? `${near.length} đơn cùng giống, bạn chọn giúp` : 'Hơi giống, cần bạn xem') : near.length > 1 ? `${near.length} đơn cùng số tiền` : 'Chỉ trùng số tiền', reason: e.length ? (near.length > 1 ? `Có ${near.length} đơn cùng ${vnd(t.in)} và đều hơi giống nội dung này, máy không đủ căn cứ để chọn.` : `Đơn ${codeOf(near[0])} cùng ${vnd(t.in)} và hơi giống nội dung, chưa đủ chắc.`) : `Nội dung không có mã, tên hay số điện thoại nào. Chỉ biết có ${near.length} đơn cùng ${vnd(t.in)}.`, cands: cands(t, near), more: Math.max(0, near.length - 4) });
    }
    // Tiền ra: không ghép, nhưng nếu nhắc tới mã đơn thì ghi chú vào đơn.
    for (const t of T) if (t.out > 0) for (const h of t.codes) if (h.g >= 3 && h.os.length === 1) onotes[O[h.os[0]].id] = `Có khoản tiền ra ${vnd(t.out)} ngày ${showDate(t.d)} nhắc tới mã này, có thể là hoàn tiền.`;
    const out = groups.sort((a, b) => (T[a.t[0]].d || 0) - (T[b.t[0]].d || 0) || a.t[0] - b.t[0]).map((g, i) => ({ id: 'g' + i, t: g.t.map((x) => T[x].id), o: g.o.map((x) => O[x].id), level: g.level, kind: g.kind, short: g.short, reason: g.reason, marks: g.marks, cands: g.cands.map((c) => ({ o: O[c.o].id, why: c.why })), more: g.more, by: 'auto' }));
    yield 1; return { groups: out, notes, onotes, seq: out.length };
  }
  function tidy(l) { const r = l.filter((x) => x && x[0] < x[1]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), out = []; for (const [a, b] of r) { const p = out[out.length - 1]; if (p && a <= p[1]) p[1] = Math.max(p[1], b); else out.push([a, b]); } return out; }
  function match(tx, orders) { const it = matchSteps(tx, orders); let r; do r = it.next(); while (!r.done); return r.value; }

  /* ---------- Sửa tay: mỗi hàm trả kết quả mới, không sửa bản cũ (nên hoàn tác chỉ là giữ bản cũ) ---------- */
  const byId = (l) => new Map(l.map((x) => [x.id, x]));
  const amounts = (data, g) => { const T = data.T || (data.T = byId(data.tx)), O = data.O || (data.O = byId(data.orders)); return { t: sum(g.t, (id) => T.get(id).in), o: sum(g.o, (id) => O.get(id).amount) }; };
  const accept = (res, ids) => { const s = new Set([].concat(ids)); return Object.assign({}, res, { groups: res.groups.map((g) => (s.has(g.id) && g.o.length ? Object.assign({}, g, { level: 'sure', by: 'user' }) : g)) }); };
  function reject(data, res, id) { const g = res.groups.find((x) => x.id === id); if (!g) return res; const O = byId(data.orders), notes = Object.assign({}, res.notes); g.t.forEach((t) => { notes[t] = g.o.length ? `Bạn đã bỏ nối với ${g.o.map((o) => O.get(o).code || O.get(o).name || 'đơn không mã').join(', ')}.` : 'Bạn đã bỏ các đơn gợi ý.'; }); return Object.assign({}, res, { groups: res.groups.filter((x) => x !== g), notes }); }
  /** Nối tay một hay nhiều khoản với một hay nhiều đơn. Cái nào đang nằm trong nhóm khác thì được gỡ ra trước. */
  function link(data, res, ts, os) {
    if (!ts.length || !os.length) return res; const st = new Set(ts), so = new Set(os), groups = [];
    for (const g of res.groups) { const t = g.t.filter((x) => !st.has(x)), o = g.o.filter((x) => !so.has(x)); if (t.length === g.t.length && o.length === g.o.length) { groups.push(g); continue; } if (t.length && o.length) { const n = Object.assign({}, g, { t, o, level: 'check', by: 'auto' }), a = amounts(data, n), df = a.t - a.o; n.kind = df < 0 ? 'under' : df > 0 ? 'over' : 'exact'; n.short = df < 0 ? `Thiếu ${vnd(-df)}` : df > 0 ? `Thừa ${vnd(df)}` : 'Đủ tiền'; n.reason = 'Nhóm này vừa bị tách bớt vì bạn nối tay chỗ khác, xem lại giúp.'; groups.push(n); } }
    const g = { id: 'g' + res.seq, t: ts.slice(), o: os.slice(), level: 'sure', kind: 'manual', by: 'user', cands: [], more: 0, marks: {} }, a = amounts(data, g), df = a.t - a.o, tail = df === 0 ? 'vừa khớp' : df < 0 ? `còn thiếu ${vnd(-df)}` : `thừa ${vnd(df)}`;
    const old = res.groups.find((x) => x.t.length === 1 && ts.length === 1 && x.t[0] === ts[0]); if (old) g.marks = old.marks; g.short = `Bạn nối, ${tail}`; g.reason = `Bạn tự nối: ${vnd(a.t)} với ${vnd(a.o)}, ${tail}.`; groups.push(g);
    return Object.assign({}, res, { groups, seq: res.seq + 1 });
  }
  /** Chia kết quả thành bốn nhóm. Mỗi khoản tiền vào thuộc đúng một nhóm nên tổng luôn khớp sao kê. */
  function summary(data, res) {
    const tIn = data.tx.filter((t) => t.in > 0), T = data.T = byId(data.tx), O = data.O = byId(data.orders), ut = new Set(), uo = new Set(), S = { sure: { n: 0, t: 0, o: 0, got: 0, short: 0, over: 0 }, check: { n: 0, t: 0, o: 0 } }, sure = [], check = [];
    for (const g of res.groups) { const a = { t: sum(g.t, (i) => T.get(i).in), o: sum(g.o, (i) => O.get(i).amount) }, k = S[g.level]; g.t.forEach((i) => ut.add(i)); g.o.forEach((i) => uo.add(i)); k.n++; k.t += a.t; k.o += a.o; if (g.level === 'sure') { k.got += Math.min(a.t, a.o); if (a.t < a.o) k.short += a.o - a.t; else k.over += a.t - a.o; sure.push(g); } else check.push(g); }
    const unknown = tIn.filter((t) => !ut.has(t.id)), unpaid = data.orders.filter((o) => !uo.has(o.id)), total = sum(tIn, (t) => t.in), orders = sum(data.orders, (o) => o.amount), u = sum(unknown, (t) => t.in), p = sum(unpaid, (o) => o.amount);
    return { total, orders, countIn: tIn.length, sure, check, unknown, unpaid, S, unknownSum: u, unpaidSum: p, missing: orders - S.sure.got, floating: total - S.sure.t, out: data.tx.filter((t) => t.out > 0), balanced: S.sure.t + S.check.t + u === total && S.sure.o + S.check.o + p === orders };
  }
  // Tìm trong danh sách, không cần gõ dấu.
  function searchText(x) { return x.code !== undefined ? fold([x.code, x.name, x.phone, x.amount, x.amount.toLocaleString('vi-VN'), showDate(x.d)].join(' ')) : fold([x.text, x.ref, x.in || x.out, (x.in || x.out).toLocaleString('vi-VN'), showDate(x.d)].join(' ')); }

  /* ---------- Xuất ---------- */
  const NAMES = { sure: 'Đã khớp', check: 'Cần xem lại', unpaid: 'Đơn chưa có tiền', unknown: 'Tiền chưa rõ của ai' };
  /** Mỗi khoản tiền vào hiện đúng một lần ở cột Tiền vào, nên cộng cột đó ra đúng tổng sao kê; cột Tiền đơn cũng vậy. */
  function exportRows(data, res) {
    const s = summary(data, res), rows = [['Kết quả', 'Người quyết', 'Lý do', 'Ngày chuyển', 'Tiền vào', 'Tiền ra', 'Nội dung sao kê', 'Mã giao dịch', 'Mã đơn', 'Khách hàng', 'Số điện thoại', 'Ngày đặt', 'Tiền đơn', 'Chênh lệch', 'Dòng sao kê', 'Dòng file đơn']];
    const line = (k, by, why, t, o, df) => rows.push([k, by, why, t ? showDate(t.d) + (t.time ? ' ' + t.time : '') : '', t && t.in ? t.in : '', t && t.out ? t.out : '', t ? t.text : '', t ? t.ref : '', o ? o.code : '', o ? o.name : '', o ? o.phone : '', o ? showDate(o.d) : '', o ? o.amount : '', df == null ? '' : df, t ? t.row : '', o ? o.row : '']);
    for (const lv of ['sure', 'check']) for (const g of s[lv]) { const a = amounts(data, g), n = Math.max(g.t.length, g.o.length), hint = g.cands.length ? ' Có thể là: ' + g.cands.map((c) => { const o = data.O.get(c.o); return (o.code || o.name) + ' (' + c.why + ')'; }).join('; ') + '.' : ''; for (let i = 0; i < n; i++) line(NAMES[lv], g.by === 'user' ? 'Bạn' : 'Máy', i ? 'Như dòng trên' : g.reason + hint, g.t[i] && data.T.get(g.t[i]), g.o[i] && data.O.get(g.o[i]), i || !g.o.length ? null : a.t - a.o); }
    s.unpaid.forEach((o) => line(NAMES.unpaid, 'Máy', res.onotes[o.id] || 'Không thấy khoản nào khớp trong sao kê.', null, o, -o.amount)); s.unknown.forEach((t) => line(NAMES.unknown, 'Máy', res.notes[t.id] || '', t, null, null)); s.out.forEach((t) => line('Tiền ra, bỏ qua', 'Máy', 'Tiền ra không dùng để đối soát.', t, null, null)); return rows;
  }
  const TEMPLATE = 'Chào {ten}, đơn {ma} đặt ngày {ngay} còn {tien} chưa thấy chuyển khoản. Khi chuyển bạn ghi giúp mã {ma} vào nội dung nhé. Nếu bạn đã chuyển rồi thì gửi mình ảnh giao dịch để kiểm lại. Cảm ơn bạn!';
  function remind(tpl, o, owed) { let s = String(tpl || TEMPLATE); if (o.d == null) s = s.replace(/\s*đặt ngày \{ngay\}/g, '').replace(/\{ngay\}/g, ''); if (!o.code) s = s.replace(/đơn \{ma\}/g, 'đơn hàng').replace(/\s*ghi giúp mã \{ma\} vào nội dung nhé/g, ' ghi giúp tên người đặt nhé').replace(/\{ma\}/g, ''); const v = { ten: o.name || 'bạn', ma: o.code, ngay: showDate(o.d), tien: vnd(owed == null ? o.amount : owed) }; return s.replace(/\{(ten|ma|ngay|tien)\}/g, (_, k) => v[k]); }
  /** Đơn cần nhắc: chưa có khoản nào, hoặc đã nhận nhưng còn thiếu. */
  function owing(data, res) { const s = summary(data, res), maybe = new Set(); s.check.forEach((g) => g.cands.forEach((c) => maybe.add(c.o))); const l = s.unpaid.map((o) => ({ o, owed: o.amount, partial: false, maybe: maybe.has(o.id) })); for (const g of s.sure) { const a = amounts(data, g); if (g.o.length === 1 && a.t < a.o) l.push({ o: data.O.get(g.o[0]), owed: a.o - a.t, partial: true }); } return l; }

  /* ---------- Lưu và khôi phục ---------- */
  const isInt = (n) => Number.isInteger(n) && n >= 0 && n < 1e13, str = (s, n) => (typeof s === 'string' ? s.slice(0, n || 2000) : '');
  const backup = (st, now) => ({ app: 'doi-soat', v: 1, savedAt: now || new Date().toISOString(), names: st.names, tx: st.tx, orders: st.orders, res: st.res, template: st.template });
  function readBackup(o) {
    const bad = () => { throw new Error('File này không phải bản sao lưu của Đối soát. Hãy chọn file có đuôi .json mà bạn đã bấm Sao lưu.'); }, hurt = () => { throw new Error('Bản sao lưu bị hỏng hoặc thiếu dữ liệu. Hãy thử bản khác, hoặc mở lại hai file gốc.'); };
    if (!o || o.app !== 'doi-soat') bad(); if (o.v !== 1 || !Array.isArray(o.tx) || !Array.isArray(o.orders) || o.tx.length > 1e5 || o.orders.length > 1e5) hurt(); const d = (x) => (Number.isInteger(x) && x > 0 && x < 60000 ? x : null);
    const tx = o.tx.map((t) => { if (!t || !/^t\d+$/.test(t.id) || !isInt(t.in) || !isInt(t.out)) hurt(); const text = str(t.text); return { id: t.id, row: isInt(t.row) ? t.row : 0, d: d(t.d), time: /^\d\d:\d\d$/.test(t.time) ? t.time : '', in: t.in, out: t.out, text, own: isInt(t.own) ? Math.min(t.own, text.length) : text.length, ref: str(t.ref, 200) }; });
    const orders = o.orders.map((x) => { if (!x || !/^o\d+$/.test(x.id) || !isInt(x.amount)) hurt(); return { id: x.id, row: isInt(x.row) ? x.row : 0, code: str(x.code, 200), amount: x.amount, name: str(x.name, 300), phone: str(x.phone, 20), d: d(x.d) }; });
    const T = byId(tx), O = byId(orders); if (T.size !== tx.length || O.size !== orders.length) hurt(); let res = null;
    if (o.res) { if (!Array.isArray(o.res.groups)) hurt(); const ut = new Set(), uo = new Set(), ids = new Set(), note = (m, ok) => { const r = {}; if (m && typeof m === 'object') for (const k of Object.keys(m)) if (ok.has(k)) r[k] = str(m[k], 500); return r; }; let seq = 0;
      const groups = o.res.groups.map((g) => { if (!g || !/^g\d+$/.test(g.id) || ids.has(g.id) || !Array.isArray(g.t) || !Array.isArray(g.o) || !g.t.length || !['sure', 'check'].includes(g.level) || (g.level === 'sure' && !g.o.length)) hurt(); ids.add(g.id); seq = Math.max(seq, +g.id.slice(1) + 1); g.t.forEach((x) => { if (!T.has(x) || !T.get(x).in || ut.has(x)) hurt(); ut.add(x); }); g.o.forEach((x) => { if (!O.has(x) || uo.has(x)) hurt(); uo.add(x); }); const marks = {}; if (g.marks && typeof g.marks === 'object') g.t.forEach((x) => { const l = g.marks[x]; if (Array.isArray(l)) marks[x] = tidy(l.filter((p) => Array.isArray(p) && isInt(p[0]) && isInt(p[1]) && p[1] <= T.get(x).text.length)); }); return { id: g.id, t: g.t.slice(), o: g.o.slice(), level: g.level, kind: str(g.kind, 20), short: str(g.short, 120), reason: str(g.reason, 600), marks, cands: (Array.isArray(g.cands) ? g.cands : []).filter((c) => c && O.has(c.o)).slice(0, 4).map((c) => ({ o: c.o, why: str(c.why, 200) })), more: isInt(g.more) ? g.more : 0, by: g.by === 'user' ? 'user' : 'auto' }; });
      res = { groups, notes: note(o.res.notes, T), onotes: note(o.res.onotes, O), seq }; }
    return { names: { tx: str(o.names && o.names.tx, 200), orders: str(o.names && o.names.orders, 200) }, tx, orders, res, template: str(o.template, 1000) || TEMPLATE, savedAt: str(o.savedAt, 40) };
  }
  return { fold, squeeze, label, vnd, parseMoney, parseDate, parsePhone, showDate, iso, ROLES, detect, detectAt, need, readStatement, readOrders, buildIndex, match, matchSteps, accept, reject, link, summary, amounts, searchText, exportRows, remind, owing, TEMPLATE, NAMES, backup, readBackup };
});
