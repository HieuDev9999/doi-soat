/* thread.js: hình học của sợi chỉ, chỉ trả về chuỗi đường SVG, không đụng tới trang. MIT.
   Khoảng giữa rộng W. Sợi ngân hàng đi từ mép trái, sợi đơn hàng đi từ mép phải, gặp nhau ở giữa rồi xoắn thành một. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Thread = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const r = (n) => Math.round(n * 100) / 100, HALF = 0.17, PITCH = 9;
  const run = (x0, y0, x1, y1) => (Math.abs(y0 - y1) < 0.4 ? `M${r(x0)} ${r(y0)}H${r(x1)}` : `M${r(x0)} ${r(y0)}C${r((x0 + x1) / 2)} ${r(y0)} ${r((x0 + x1) / 2)} ${r(y1)} ${r(x1)} ${r(y1)}`);
  /** Sợi căng: L, R là độ cao các đầu bên trái, bên phải. twist 0..1 là độ xoắn đã lan ra. */
  function cord(W, L, R, twist) {
    const yc = (L.reduce((a, b) => a + b, 0) / L.length + R.reduce((a, b) => a + b, 0) / R.length) / 2, h = Math.max(0, (W < 120 ? 0.34 : HALF) * W * twist), xa = W / 2 - h, xb = W / 2 + h, d = { yc, bank: L.map((y) => run(0, y, xa, yc)).join(''), order: R.map((y) => run(W, y, xb, yc)).join(''), a: '', b: '', over: '', core: '' };
    if (h < PITCH) return d;
    const n = Math.max(2, Math.round((xb - xa) / PITCH)), len = (xb - xa) / n, A = 2.1; let a = '', b = '', over = '';
    // Mỗi nửa vòng là một cung; hai sợi đổi bên ở mỗi chỗ giao, sợi xanh nằm trên ở các chỗ giao chẵn.
    const seg = (i, s) => { const x = xa + i * len; return `C${r(x + len * 0.36)} ${r(yc + s * A * 1.33)} ${r(x + len * 0.64)} ${r(yc + s * A * 1.33)} ${r(x + len)} ${r(yc)}`; };
    a = b = `M${r(xa)} ${r(yc)}`; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; a += seg(i, s); b += seg(i, -s); }
    for (let i = 2; i < n; i += 2) { const x = xa + i * len; over += `M${r(x - len * 0.42)} ${r(yc + A * 0.86)}L${r(x + len * 0.42)} ${r(yc - A * 0.86)}`; }
    d.a = a; d.b = b; d.over = over; d.core = `M${r(xa)} ${r(yc)}H${r(xb)}`; return d;
  }
  /** Sợi chùng cho cặp còn ngờ: từ các đầu trái tới nút, rồi tới các đầu phải. */
  function slack(W, L, R, many) {
    const x = many ? W * 0.68 : W / 2, y = (many ? L.reduce((a, b) => a + b, 0) / L.length : Math.min(L[0], R.length ? R[0] : L[0])) + 11;
    const left = L.map((y0) => `M0 ${r(y0)}C${r(x * 0.42)} ${r(y0 + 3)} ${r(x * 0.62)} ${r(y + 3)} ${r(x)} ${r(y)}`).join(''), right = R.map((y1) => { const w = W - x; return `M${W} ${r(y1)}C${r(W - w * 0.42)} ${r(y1 + 3)} ${r(W - w * 0.62)} ${r(y + 3)} ${r(x)} ${r(y)}`; }).join('');
    return { x: r(x), y: r(y), left, right };
  }
  /** Đầu chỉ thõng, tua ở cuối. seed làm mỗi sợi buông hơi khác nhau nhưng luôn như cũ khi vẽ lại. */
  function loose(W, y, right, seed, fix) {
    const u = ((seed * 2654435761) >>> 0) / 4294967296, len = fix || 26 + u * 26, drop = fix ? 7 : 13 + ((seed * 7) % 5) * 1.8, X = (x) => r(right ? W - x : x), ex = len, ey = y + drop;
    return { d: `M${X(0)} ${r(y)}C${X(len * 0.42)} ${r(y - 1)} ${X(len * 0.86)} ${r(y + drop * 0.22)} ${X(ex)} ${r(ey)}`, fray: [-2.6, 0.2, 2.4].map((k, i) => `M${X(ex)} ${r(ey)}Q${X(ex + k * 0.3)} ${r(ey + 3)} ${X(ex + k)} ${r(ey + 5.5 + (i % 2) * 1.6)}`).join('') };
  }
  return { cord, slack, loose };
});
