'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), C = require('../core.js'), X = require('../lib/xlsx-lite.js'), gen = require('./gen.cjs'), SAMPLE = require('../data.js');
const D = (s) => C.parseDate(s).d, plain = (s) => s.replace(/\u00a0/g, ' ');
const O = (code, amount, name = '', phone = '', d = '01/12/2026') => ({ code, amount, name, phone, d: d ? D(d) : null });
const T = (text, amount, d = '02/12/2026', x = {}) => Object.assign({ text, in: amount, out: 0, d: d ? D(d) : null, time: '', ref: '' }, x);
function run(tx, orders) { tx = tx.map((t, i) => Object.assign({ id: 't' + i, row: i + 2, own: t.text.length }, t)); orders = orders.map((o, i) => Object.assign({ id: 'o' + i, row: i + 2 }, o)); const data = { tx, orders }, res = C.match(tx, orders); return { data, res, of: (i) => res.groups.find((g) => g.t.includes('t' + i)), sum: C.summary(data, res) }; }
const sure = (r, i, os) => { const g = r.of(i); assert.ok(g, 'khoản ' + i + ' không có nhóm'); assert.equal(g.level, 'sure', g.reason); assert.deepEqual(g.o, os); return g; }, check = (r, i) => { const g = r.of(i); assert.ok(g); assert.equal(g.level, 'check', g.reason); return g; };
const read = (rows, kind) => { const d = C.detect(rows, kind); return { d, r: kind === 'orders' ? C.readOrders(rows, d) : C.readStatement(rows, d) }; };

test('số tiền: các kiểu viết hay gặp', () => {
  const ok = { '1.234.567,00': 1234567, '1,234,567': 1234567, '+500,000 VND': 500000, '-500.000 đ': -500000, '(500,000)': -500000, '500000': 500000, '500000.0': 500000, '1.234.567': 1234567, '1,234,567.00': 1234567, '1 234 567': 1234567, '350k': 350000, '1tr2': 1200000, '1,5tr': 1500000, '1.234': 1234, 'VND 20,000': 20000, '−30.000': -30000, '0': 0 };
  for (const k in ok) assert.equal(C.parseMoney(k), ok[k], k); for (const bad of ['', 'abc', '12.34.5', '1,2345,678', 'DH1023', '12/05', null, undefined, '99999999999999999']) assert.equal(C.parseMoney(bad), null, String(bad));
});
test('ngày: ngày trước tháng, ISO, có giờ, số seri Excel, ngày không có thật', () => {
  assert.deepEqual(C.parseDate('05/12/2026 14:20:33'), { d: D('2026-12-05'), time: '14:20' }); assert.equal(C.showDate(D('5-1-26')), '05/01/2026'); assert.equal(C.showDate(C.parseDate('46000').d), '09/12/2025'); assert.equal(C.parseDate('31/02/2026'), null); assert.equal(C.parseDate('xin chào'), null); assert.equal(C.showDate(C.parseDate('12/25/2026', 'mdy').d), '25/12/2026');
});
test('bố cục 1: rác ở đầu, cột nợ và có riêng, dòng tổng ở cuối', () => {
  const { d, r } = read(SAMPLE.statement, 'statement'); assert.equal(d.header, 5); assert.deepEqual([d.map.date, d.map.debit, d.map.credit, d.map.desc, d.map.ref], [0, 2, 3, 4, 1]); assert.equal(r.items.length, 21); assert.equal(r.total, 7961480); assert.deepEqual(r.footer, { value: 7961480, ok: true }); assert.equal(r.skipped.length, 2);
});
test('bố cục 2: một cột có dấu, kiểu "+500,000 VND"', () => {
  const { d, r } = read([['Lịch sử giao dịch'], ['Thời gian', 'Số tiền GD', 'Số dư', 'Mô tả'], ['05/12/2026 10:00', '+500,000 VND', '1,500,000 VND', 'DH1 ck'], ['06/12/2026 11:30', '-20,000 VND', '1,480,000 VND', 'phi']], 'statement'); assert.equal(d.header, 1); assert.equal(d.map.amount, 1); assert.equal(d.map.balance, 2); assert.equal(r.total, 500000); assert.equal(r.out, 20000); assert.equal(r.unsigned, false); assert.equal(r.items[0].time, '10:00');
});
test('bố cục 3: tiêu đề hai tầng, số kiểu 1.234.567,00, nội dung ngắt dòng', () => {
  const { d, r } = read([['', 'SAO KÊ'], ['STT', 'Ngày', 'Diễn giải', 'Số tiền', '', 'Số dư'], ['', '', '', 'Ghi nợ', 'Ghi có', ''], ['1', '05/12/2026', 'NGUYEN VAN A chuyen', '', '1.234.567,00', '9.000.000,00'], ['', '', 'tien DH1023', '', '', ''], ['2', '06/12/2026', 'phi SMS', '11.000,00', '0,00', '8.989.000,00'], ['Tổng', '', '', '11.000,00', '1.234.567,00', '']], 'statement');
  assert.equal(d.start, 3); assert.equal(d.map.credit, 4); assert.equal(d.map.debit, 3); assert.equal(r.items[0].in, 1234567); assert.equal(r.items[0].text, 'NGUYEN VAN A chuyen tien DH1023'); assert.equal(r.items[1].out, 11000); assert.ok(r.footer.ok);
});
test('bố cục 4: song ngữ, cột loại C/D, có tên người chuyển', () => {
  const { d, r } = read([['Ngày giao dịch\nTransaction date', 'Loại GD', 'Số tiền\nAmount', 'Tên đối ứng', 'Nội dung\nDescription', 'Số dư\nBalance'], ['2026-12-05', 'C', '350,000', 'LE THU HA', 'ck tien', '1'], ['2026-12-05', 'D', '50,000', 'SHOP A', 'mua', '1']], 'statement'); assert.equal(d.map.sign, 1); assert.equal(d.map.who, 3); assert.equal(r.total, 350000); assert.equal(r.out, 50000); assert.equal(r.items[0].text, 'ck tien · LE THU HA'); assert.equal(r.items[0].own, 7);
});
test('bố cục 5: CSV không có tiêu đề; bố cục 6: dùng dấu chấm phẩy, tháng trước ngày', () => {
  const a = read(X.parseCsv('05/12/2026,"350,000",MBVCB DH1023 chuyen tien\n06/12/2026,"-20,000",phi giao hang thang'), 'statement'); assert.equal(a.d.header, -1); assert.deepEqual([a.d.map.date, a.d.map.amount, a.d.map.desc], [0, 1, 2]); assert.equal(a.r.total, 350000);
  const b = read(X.parseCsv('Date;Details;Debit;Credit\n12/05/2026;DH1;;100.000\n12/25/2026;DH2;5.000;'), 'statement'); assert.equal(C.showDate(b.r.items[1].d), '25/12/2026'); assert.equal(C.showDate(b.r.items[0].d), '05/12/2026');
});
test('đơn hàng: nhận đúng cột, không nhầm mã sản phẩm hay tên sản phẩm', () => {
  const { d, r } = read([['Shop'], ['Mã sản phẩm', 'Tên sản phẩm', 'Mã đơn hàng', 'Ngày đặt', 'Tên khách', 'SĐT', 'Đơn giá', 'Tổng tiền'], ['SP1', 'Áo', 'DH1', '01/12/2026', 'Lan', '912345678', '100.000', '200.000'], ['SP1', 'Áo', 'DH2', '01/12/2026', 'Hà', '+84 912 345 679', '100.000', '0'], ['', '', '', '', '', '', '', ''], ['Tổng cộng', '', '', '', '', '', '', '200.000']], 'orders');
  assert.deepEqual([d.map.code, d.map.name, d.map.phone, d.map.amount, d.map.date], [2, 4, 5, 7, 3]); assert.equal(r.items.length, 1); assert.equal(r.items[0].phone, '0912345678'); assert.deepEqual(r.skipped.map((s) => s.why), ['đơn 0 đ', 'dòng tổng hoặc ghi chú']);
});
test('thiếu cột thì báo thiếu, bảng rỗng không làm hỏng', () => { assert.deepEqual(C.detect([['a', 'b'], ['x', 'y']], 'statement').missing.includes('amount'), true); for (const rows of [[], [[]], [['x']], [[''], ['']]]) for (const k of ['statement', 'orders']) { const d = C.detect(rows, k); assert.ok(d.missing.length); } assert.deepEqual(C.match([], []).groups, []); });

test('mã đơn viết đủ kiểu đều nhận ra và chắc chắn', () => {
  for (const s of ['CK DH1023 a Minh', 'dh 10 23', 'MBVCB.123456.DH1023.CT tu 0123456789 toi 0000000000', 'ĐH1023', 'dh-1023', 'DH.1023 ck', 'CKDH1023aMinh', 'đơn 1023', 'don hang so DH 1023', 'thanh toan dh1023', 'DH1023'.normalize('NFD') + ' cảm ơn'.normalize('NFD')]) { const r = run([T(s, 350000)], [O('DH1023', 350000), O('DH1024', 350000)]), g = sure(r, 0, ['o0']); assert.match(g.reason, /DH1023|1023/, s); }
});
test('không nhầm mã nằm trong số khác hoặc mã dài hơn', () => {
  assert.equal(run([T('DH10234 ck', 350000)], [O('DH1023', 350000)]).of(0).level, 'check'); assert.equal(run([T('FT991023456 chuyen tien', 350000)], [O('DH1023', 350000)]).of(0).level, 'check'); sure(run([T('DH1023', 200000)], [O('DH102', 200000), O('DH1023', 200000)]), 0, ['o1']); assert.equal(run([T('dh 10 23', 200000)], [O('DH10', 200000), O('DH1023', 200000)]).of(0).level, 'check');
});
test('mã bị cắt: chỉ gợi ý, và mã ngắn ở cuối cũng bị nghi khi có mã dài hơn cùng tiền', () => { const g = check(run([T('thanh toan tien hang DH102', 200000)], [O('DH1023', 200000), O('DH2000', 200000)]), 0); assert.equal((g.o[0] || g.cands[0].o), 'o0'); check(run([T('tt tien hang DH102', 200000)], [O('DH102', 200000), O('DH1023', 200000)]), 0); });
test('không bao giờ chắc chắn chỉ vì trùng số tiền', () => {
  const one = check(run([T('chuyen tien', 777000)], [O('DH1', 777000)]), 0); assert.deepEqual(one.o, []); assert.equal(one.cands.length, 1); const many = check(run([T('ck tien ao', 199000)], [O('DH1001', 199000, 'Lê Lan'), O('DH1002', 199000, 'Vũ Nga'), O('DH1003', 199000, 'Đỗ Tú')]), 0); assert.deepEqual(many.o, []); assert.equal(many.cands.length, 3); assert.match(plain(many.reason), /3 đơn cùng 199\.000 đ/);
});
test('đúng số điện thoại và đúng tiền thì chắc, hai đơn giống nhau thì không', () => { for (const p of ['0900000123', '0900 000 123', '84900000123', '0900.000.123']) sure(run([T('sdt ' + p + ' mua ao', 200000)], [O('DH1', 200000, 'A', '0900000123'), O('DH2', 200000, 'B', '0900000124')]), 0, ['o0']); const g = check(run([T('0900000123', 200000)], [O('DH1', 200000, 'A', '0900000123'), O('DH2', 200000, 'A', '0900000123')]), 0); assert.deepEqual(g.o, []); assert.equal(g.cands.length, 2); });
test('đúng tên và đúng tiền chỉ là gợi ý; hai người trùng tên thì liệt kê', () => { const g = check(run([T('NGO THANH BINH chuyen tien', 540000)], [O('DH1', 540000, 'Ngô Thanh Bình'), O('DH2', 540000, 'Lê Hà')]), 0); assert.deepEqual(g.o, ['o0']); assert.match(g.reason, /xác nhận/); const h = check(run([T('NGO THANH BINH chuyen tien', 540000)], [O('DH1', 540000, 'Ngô Thanh Bình'), O('DH2', 540000, 'Ngô Thanh Bình')]), 0); assert.equal(h.o.length, 0); assert.equal(h.cands.length, 2); });
test('một khoản trả nhiều đơn; cọc rồi trả nốt', () => {
  sure(run([T('tt DH1021 va DH1022', 590000)], [O('DH1021', 280000), O('DH1022', 310000)]), 0, ['o0', 'o1']); sure(run([T('DH1021, 1022', 590000)], [O('DH1021', 280000), O('DH1022', 310000)]), 0, ['o0', 'o1']); const r = run([T('DH1019 coc', 500000), T('dh1019 not', 750000, '05/12/2026')], [O('DH1019', 1250000)]), g = sure(r, 0, ['o0']); assert.deepEqual(g.t, ['t0', 't1']); assert.equal(r.sum.missing, 0);
  const x = check(run([T('DH1019 coc', 500000), T('TRAN VAN HAI tt not', 750000, '05/12/2026')], [O('DH1019', 1250000, 'Trần Văn Hải')]), 1); assert.deepEqual(x.t, ['t0', 't1']); assert.equal(x.kind, 'split');
});
test('thiếu, thừa, chuyển trùng, sao kê lặp dòng', () => {
  assert.match(plain(check(run([T('DH1', 1), T('DH1028', 350000)], [O('DH1028', 380000)]), 1).short), /Thiếu 30\.000 đ/); assert.match(plain(check(run([T('DH1028', 400000)], [O('DH1028', 380000)]), 0).reason), /thừa 20\.000 đ/);
  const r = run([T('DH1029 NGUYEN VAN TOAN', 450000), T('DH1029 NGUYEN VAN TOAN', 450000, '03/12/2026')], [O('DH1029', 450000, 'Nguyễn Văn Toàn')]); sure(r, 0, ['o0']); assert.equal(check(r, 1).kind, 'dup'); assert.equal(check(run([T('DH1', 5), T('DH1029', 450000), T('DH1029', 450000, '03/12/2026')], [O('DH1029', 450000)]), 1).level, 'check');
  const w = run([T('DH1029', 450000, '02/12/2026', { time: '10:00', ref: 'F1' }), T('DH1029', 450000, '02/12/2026', { time: '10:00', ref: 'F1' })], [O('DH1029', 450000)]); sure(w, 0, ['o0']); assert.equal(check(w, 1).kind, 'twin');
});
test('mã một đằng tên một nẻo, mã trùng dòng, ngày vô lý: không dám chắc', () => { assert.match(check(run([T('DH1001 LE THU HA chuyen tien', 200000)], [O('DH1001', 200000, 'Vũ Văn Nam'), O('DH1002', 200000, 'Lê Thu Hà')]), 0).reason, /tên người chuyển/); check(run([T('DH1001', 200000)], [O('DH1001', 200000), O('DH1001', 200000)]), 0); assert.match(check(run([T('DH1001', 200000, '01/10/2026')], [O('DH1001', 200000)]), 0).reason, /ngày chuyển lệch xa/); });
test('tiền ra bị bỏ qua nhưng ghi chú vào đơn; tiền lạ nằm ở nhóm chưa rõ', () => { const r = run([T('Hoan tien DH1001', 0, '02/12/2026', { out: 200000 }), T('Lai tien gui', 1234)], [O('DH1001', 200000)]); assert.equal(r.res.groups.length, 0); assert.match(r.res.onotes.o0, /hoàn tiền/); assert.equal(r.sum.unknown.length, 1); assert.equal(r.sum.unpaid.length, 1); assert.equal(r.sum.out.length, 1); assert.ok(r.res.notes.t1); });

test('bộ nhiễu có đáp án: 12 bộ, 4 kiểu mã, "chắc chắn" đúng 100%', () => {
  const codes = [undefined, (i) => String(204500 + i * 7), (i) => 'SP-2026-' + String(i + 1).padStart(4, '0'), (i) => (i % 2 ? 'DH' : 'HD') + (101 + (i >> 1))]; let n = 0;
  for (let s = 1; s <= 12; s++) { const d = gen(500, 1000 + s, codes[s % 4]), res = C.match(d.tx, d.orders), k = gen.score(d, res); n += k.sure; assert.deepEqual(k.wrong.map((w) => w.t.text + ' => ' + w.g.reason), []); assert.ok(k.recall > 0.4, 'bộ ' + s + ' chỉ tự ghép ' + k.recall); assert.ok(k.found > 0.88, 'bộ ' + s + ' tìm ra ' + k.found); assert.ok(C.summary(d, res).balanced); } assert.ok(n > 2500);
});
test('cùng dữ liệu cho cùng kết quả', () => { const d = gen(600, 5), a = JSON.stringify(C.match(d.tx, d.orders)); assert.equal(JSON.stringify(C.match(JSON.parse(JSON.stringify(d.tx)), JSON.parse(JSON.stringify(d.orders)))), a); });
test('5.000 x 5.000 dòng trong vài giây, chia thành nhịp ngắn', () => { const d = gen(5200, 77); d.orders.length = Math.min(d.orders.length, 5200); assert.ok(d.tx.length >= 5000); const it = C.matchSteps(d.tx, d.orders), t0 = Date.now(); let last = t0, max = 0, r, p = 0; do { r = it.next(); const n = Date.now(); max = Math.max(max, n - last); last = n; if (!r.done) { assert.ok(r.value >= 0 && r.value <= 1); p++; } } while (!r.done); assert.ok(last - t0 < 6000, last - t0 + ' ms'); assert.ok(max < 800, 'nhịp dài nhất ' + max + ' ms'); assert.ok(p > 100); });
test('mọi khoản và mọi đơn thuộc đúng một nhóm, tổng khớp tuyệt đối kể cả sau khi sửa tay', () => {
  const d = gen(300, 9); let res = C.match(d.tx, d.orders); const total = d.tx.reduce((a, t) => a + t.in, 0), ok = () => { const s = C.summary(d, res); assert.equal(s.S.sure.t + s.S.check.t + s.unknownSum, total); assert.ok(s.balanced); const seen = res.groups.flatMap((g) => g.t.concat(g.o)); assert.equal(new Set(seen).size, seen.length); return s; }; let s = ok();
  res = C.accept(res, s.check.filter((g) => g.o.length).slice(0, 5).map((g) => g.id)); s = ok(); res = C.reject(d, res, s.sure[0].id); s = ok(); res = C.link(d, res, [s.unknown[0].id, s.sure[1].t[0]], [s.unpaid[0].id, s.check.find((g) => g.o.length).o[0]]); s = ok(); assert.equal(res.groups.at(-1).by, 'user');
});
test('sửa tay không đụng bản cũ; tách nhóm thì phần còn lại chờ xem', () => { const r = run([T('DH1019 coc', 500000), T('dh1019 not', 750000)], [O('DH1019', 1250000), O('DH1', 750000)]), was = JSON.stringify(r.res), n = C.link(r.data, r.res, ['t1'], ['o1']); assert.equal(JSON.stringify(r.res), was); assert.equal(n.groups[0].level, 'check'); assert.match(plain(n.groups[0].short), /Thiếu 750\.000 đ/); });
test('vị trí tô sáng trỏ đúng chữ trong nội dung gốc, cả khi có dấu rời', () => { const text = 'Chị Hà'.normalize('NFD') + ' trả đơn ĐH 10-23 nhé', r = run([T(text, 350000)], [O('DH1023', 350000)]), g = r.of(0), [a, b] = g.marks.t0[0]; assert.equal(text.slice(a, b), 'ĐH 10-23'); });
test('xuất Excel: cộng cột Tiền vào ra đúng tổng sao kê, đọc lại được', async () => {
  const d = gen(200, 3), res = C.match(d.tx, d.orders), rows = C.exportRows(d, res), h = rows[0], back = await X.readTable(X.writeXlsx(rows, 'Đối soát'), 'a.xlsx'), col = (n) => back.slice(1).reduce((a, r) => a + Number(r[h.indexOf(n)] || 0), 0); assert.equal(col('Tiền vào'), d.tx.reduce((a, t) => a + t.in, 0)); assert.equal(col('Tiền ra'), d.tx.reduce((a, t) => a + t.out, 0)); assert.equal(col('Tiền đơn'), d.orders.reduce((a, o) => a + o.amount, 0)); for (const k of Object.values(C.NAMES)) assert.ok(back.some((r) => r[0] === k), k); assert.ok(back.slice(1).filter((r) => r[0] === 'Đã khớp').every((r) => r[2]));
});
test('CSV không để nội dung sao kê thành công thức', () => { const r = run([T('=HYPERLINK("x")', 1000)], [O('DH1', 5000)]); assert.match(X.toCsv(C.exportRows(r.data, r.res)), /'=HYPERLINK/); });
test('tin nhắc: điền đủ, thiếu trường vẫn đọc được, đơn trả thiếu nhắc đúng phần còn lại', () => {
  assert.match(plain(C.remind(C.TEMPLATE, O('DH1', 200000, 'Lan'))), /Chào Lan, đơn DH1 đặt ngày 01\/12\/2026 còn 200\.000 đ/); const s = C.remind('', O('', 200000, '', '', null)); assert.ok(!/[{}]|undefined|null/.test(s), s); assert.match(s, /Chào bạn, đơn hàng còn/); const r = run([T('DH1028', 350000)], [O('DH1028', 380000), O('DH1029', 100000)]), l = C.owing(r.data, C.accept(r.res, r.of(0).id)); assert.deepEqual(l.map((x) => [x.o.code, x.owed, x.partial]), [['DH1029', 100000, false], ['DH1028', 30000, true]]);
  const m = run([T('ck', 100000)], [O('DH1', 100000)]); assert.equal(C.owing(m.data, m.res)[0].maybe, true);
});
test('sao lưu rồi khôi phục giống hệt; file sai bị từ chối', () => {
  const d = gen(80, 4), res = C.match(d.tx, d.orders), b = JSON.parse(JSON.stringify(C.backup({ names: { tx: 'a', orders: 'b' }, tx: d.tx, orders: d.orders, res, template: 'x' }))), o = C.readBackup(b); assert.deepEqual(C.summary({ tx: o.tx, orders: o.orders }, o.res).missing, C.summary(d, res).missing); assert.deepEqual(o.res.groups, JSON.parse(JSON.stringify(res.groups)));
  for (const bad of [null, {}, [], { app: 'khác' }]) assert.throws(() => C.readBackup(bad), /không phải bản sao lưu/); const mut = (f) => { const x = JSON.parse(JSON.stringify(b)); f(x); return x; }; for (const f of [(x) => { x.tx[0].in = 'nhiều'; }, (x) => { x.orders[0].amount = -5; }, (x) => { x.res.groups[0].t = ['t99999']; }, (x) => { x.res.groups.push(x.res.groups[0]); }, (x) => { x.tx = 5; }]) assert.throws(() => C.readBackup(mut(f)), /bị hỏng/);
});
