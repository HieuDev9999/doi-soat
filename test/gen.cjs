/* Sinh bộ dữ liệu nhiễu có đáp án biết trước, để đo độ chính xác. Tên, số điện thoại đều bịa. */
const C = require('../core.js');
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô'], DEM = ['Thị', 'Văn', 'Minh', 'Thu', 'Đức', 'Ngọc', 'Thanh', 'Hải', 'Quốc', 'Bảo'], TEN = ['An', 'Bình', 'Chi', 'Dung', 'Giang', 'Hà', 'Hương', 'Khánh', 'Lan', 'Linh', 'Mai', 'Minh', 'Nam', 'Nga', 'Phương', 'Quân', 'Sơn', 'Thảo', 'Toàn', 'Trang', 'Tú', 'Vy', 'Yến'];
const PRICE = [99, 120, 150, 180, 199, 220, 250, 280, 299, 320, 350, 399, 450, 500, 650];
/** truth: Map mã khoản -> tập mã đơn thật. Khoản lạ có tập rỗng. */
module.exports = function gen(n, seed, codeOf) {
  const R = rng(seed), pick = (a) => a[Math.floor(R() * a.length)], int = (a, b) => a + Math.floor(R() * (b - a + 1)), P = (p) => R() < p, D0 = C.parseDate('01/11/2026').d, mk = codeOf || ((i) => 'DH' + (1001 + i));
  const orders = Array.from({ length: n }, (_, i) => ({ id: 'o' + i, row: i + 2, code: mk(i), amount: P(0.8) ? pick(PRICE) * 1000 : int(80, 3000) * 1000, name: [pick(HO), pick(DEM), pick(TEN)].join(' '), phone: '0900' + String(100000 + i).slice(-6), d: D0 + Math.floor((i / n) * 28) }));
  const tx = [], truth = new Map(), free = orders.map((_, i) => i);
  const add = (o, amount, text, dd) => { const t = { id: 't' + tx.length, row: tx.length + 9, d: (o ? o.d : D0 + int(0, 28)) + (dd == null ? pick([0, 0, 0, 1, 1, 2, 3, 6]) : dd), time: `${String(int(7, 23)).padStart(2, '0')}:${String(int(0, 59)).padStart(2, '0')}`, in: amount, out: 0, text, ref: 'FT' + int(1e8, 9e8) }; t.own = t.text.length; tx.push(t); return t; }, set = (t, l) => truth.set(t.id, new Set(l.map((x) => x.id)));
  const ref = () => pick(['MBVCB.' + int(1e8, 9e9) + '.', 'IBFT ', 'QR ', '', '', '', `FT${int(1e6, 9e6)} `, `${int(1000, 9999)}-`]), tail = () => pick(['', '', '.CT tu 0' + int(1e8, 9e8) + ' toi 0000000000', ' GD ' + int(1e5, 9e5) + '-' + int(10, 99), ' ' + int(100, 9999), ' luc ' + int(8, 22) + 'h' + int(10, 59)]);
  const mangle = (c) => { const m = /^(\D*)(\d+)$/.exec(c) || [0, '', c]; return pick([c, c, c.toLowerCase(), `${m[1]} ${m[2]}`, `${m[1]}-${m[2]}`, `${m[1].toLowerCase()} ${m[2].slice(0, 2)} ${m[2].slice(2)}`, `CK${c}`, `${c}aMinh`, `đơn ${m[1]}${m[2]}`, `${m[1]}.${m[2]}`]); }, up = (s) => C.fold(s);
  while (free.length > 6) {
    const o = orders[free.shift()], k = R(), who = pick(['', ' ' + up(o.name) + ' chuyen tien', ' ' + o.name, '']);
    if (k < 0.42) set(add(o, o.amount, ref() + mangle(o.code) + who + tail()), [o]);
    else if (k < 0.5) set(add(o, o.amount, ref() + up(o.name) + ' chuyen tien' + tail()), [o]);
    else if (k < 0.55) set(add(o, o.amount, `${ref()}sdt ${pick([o.phone, o.phone.replace(/(\d{4})(\d{3})/, '$1.$2.'), '84' + o.phone.slice(1)])}${tail()}`), [o]);
    else if (k < 0.59) set(add(o, o.amount, `don ${o.code.replace(/\D/g, '')}${who}`), [o]);
    else if (k < 0.62) set(add(o, o.amount, 'thanh toan tien hang ' + o.code.slice(0, -1)), [o]); // bị cắt
    else if (k < 0.66) { const p = orders[free.shift()], q = P(0.4) ? orders[free.shift()] : null, l = [o, p, q].filter(Boolean); set(add(p, l.reduce((a, x) => a + x.amount, 0), ref() + l.map((x) => x.code).join(pick([' ', ', ', '+', ' va '])) + who), l); }
    else if (k < 0.71) { const a = Math.round(o.amount * 0.4 / 1000) * 1000; set(add(o, a, `${mangle(o.code)} coc`, 0), [o]); set(add(o, o.amount - a, pick([`${o.code} con lai`, up(o.name) + ' tt not']), 3), [o]); }
    else if (k < 0.74) set(add(o, o.amount - int(1, 9) * 10000, mangle(o.code) + who), [o]);
    else if (k < 0.77) set(add(o, o.amount + int(1, 9) * 10000, mangle(o.code) + who), [o]);
    else if (k < 0.8) { set(add(o, o.amount, o.code + ' ck', 0), [o]); set(add(o, o.amount, o.code + ' ck lai', 1), [o]); }
    else if (k < 0.84) { const w = orders[int(0, n - 1)]; set(add(o, o.amount, `${w.code} ${up(o.name)} chuyen tien`), [o]); } // ghi nhầm mã của người khác
    else if (k < 0.88) set(add(o, o.amount, pick(['chuyen tien', 'ck tien hang', 'thanh toan', 'tien ao']) + tail()), [o]);
    else if (k < 0.92) set(add(null, pick(PRICE) * 1000, pick(['Lai tien gui', 'IBFT ' + up([pick(HO), pick(DEM), pick(TEN)].join(' ')) + ' chuyen tien', 'tra no', 'mung sinh nhat']) + tail()), []);
    else if (k < 0.95) { const t = add(o, 0, 'Hoan tien ' + o.code); t.out = o.amount; } // tiền ra; đơn chưa có tiền vào
    // còn lại: đơn chưa trả
  }
  const order = tx.map((t, i) => [R(), i]).sort((a, b) => a[0] - b[0]).map((x) => tx[x[1]]).sort((a, b) => a.d - b.d);
  return { tx: order, orders, truth };
};
/** So kết quả với đáp án. */
module.exports.score = function (data, res) {
  const same = (a, b) => a.size === b.length && b.every((x) => a.has(x)), wrong = []; let sure = 0, ok = 0, check = 0, checkOk = 0, listed = 0;
  for (const g of res.groups) for (const t of g.t) { const want = data.truth.get(t); if (g.level === 'sure') { sure++; if (same(want, g.o)) ok++; else wrong.push({ g, t: data.tx.find((x) => x.id === t), want: [...want] }); } else { check++; if (g.o.length && same(want, g.o)) checkOk++; else if (g.cands.some((c) => want.has(c.o))) listed++; } }
  const payable = [...data.truth.values()].filter((s) => s.size).length; return { sure, ok, wrong, check, checkOk, listed, payable, precision: sure ? ok / sure : 1, recall: ok / payable, found: (ok + checkOk + listed) / payable };
};
