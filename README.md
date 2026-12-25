# Đối soát

So sao kê ngân hàng với danh sách đơn hàng, ngay trên máy bạn: đơn nào đã có tiền, đơn nào chưa, khoản nào chưa rõ của ai.

Dành cho người bán hàng nhỏ đang dò chuyển khoản bằng mắt.

![Sao kê mẫu bên trái, đơn hàng mẫu bên phải](docs/man-hinh.jpg)

Trên điện thoại:

<img src="docs/dien-thoai.jpg" width="300" alt="Trên điện thoại">

## Làm được gì

- Đọc file `.xlsx`, `.csv` hoặc bảng bạn chép rồi dán vào. Tự tìm dòng tiêu đề, cột ngày, tiền vào, tiền ra, nội dung. Đoán sai thì bạn chọn lại cột, lần sau gặp mẫu file đó sẽ nhớ.
- Tìm mã đơn trong nội dung chuyển khoản dù viết thường, viết rời, thiếu gạch hay dính chữ: `dh 10 23`, `CKDH1023aMinh`, `MBVCB.123456.DH1023.CT tu ...`
- Xét thêm số tiền, số điện thoại, tên khách và ngày. Mỗi cặp có một câu lý do.
- Nhận ra một khoản trả nhiều đơn, cọc rồi trả nốt, chuyển thiếu, chuyển thừa, chuyển trùng, dòng sao kê bị lặp.
- Nhiều đơn cùng số tiền mà không có dấu hiệu gì thêm thì liệt kê để bạn chọn, không tự chọn thay.
- Bạn nhận, bỏ, nối tay từng cặp. Có hoàn tác.
- Xuất Excel hoặc CSV. Chép tin nhắc cho từng đơn chưa có tiền.

## Dùng ngay

1. Tải file `dist/doi-soat.html`.
2. Mở bằng trình duyệt (Chrome, Edge, Safari, Firefox bản mới). Không cần cài gì, không cần mạng.
3. Trang mở ra với dữ liệu mẫu. Bấm **Đối soát** để xem thử, rồi bấm **Xóa mẫu, dùng file của bạn**.

## Ví dụ

Vài dòng trong dữ liệu mẫu có sẵn:

| Nội dung sao kê | Tiền vào | Kết quả | Lý do công cụ đưa ra |
|---|---:|---|---|
| `dh 10 20 chi Ha nha` | 420.000 | Đã khớp DH1020 | Nội dung có mã DH1020 viết rời “dh 10 20”, đúng 420.000 đ, chuyển sau khi đặt 1 ngày. |
| `Pham Minh Duc tt DH1021 va DH1022` | 590.000 | Đã khớp hai đơn | Nội dung có 2 mã DH1021, DH1022, cộng lại đúng 590.000 đ. |
| `DH1028 do bao khanh` | 350.000 | Cần xem lại | Nội dung có mã DH1028, nhưng tiền vào 350.000 đ, thiếu 30.000 đ so với đơn. |
| `NGO THANH BINH chuyen tien` | 540.000 | Cần xem lại | Nội dung có tên Ngô Thanh Bình, đúng 540.000 đ, chuyển sau khi đặt 1 ngày. Không có mã đơn nên cần bạn xác nhận. |
| `chuyen tien ao` | 199.000 | Cần xem lại | Nội dung không có mã, tên hay số điện thoại nào. Chỉ biết có 3 đơn cùng 199.000 đ. |

Cả bảng mẫu: tiền vào 7.961.480 đ = đã khớp 5.910.000 + cần xem 1.539.000 + chưa rõ 512.480. Ba số này luôn cộng lại đúng bằng tổng tiền vào đọc được từ sao kê.

## Khi nào công cụ dám nói “đã khớp”

- Có mã đơn rõ ràng và số tiền đúng, hoặc nhiều khoản cùng ghi một mã cộng lại đúng.
- Có đúng số điện thoại và đúng số tiền, và chỉ một đơn như vậy.

Chỉ trùng số tiền, hoặc chỉ trùng tên và số tiền, thì luôn nằm ở “Cần xem lại”.

Bộ kiểm thử có 12 bộ dữ liệu bịa, mỗi bộ 500 đơn, cố ý làm nhiễu và biết trước đáp án. Mọi cặp được ghi là chắc chắn đều đúng. Khoảng 57% khoản tiền của khách được ghép chắc chắn, khoảng 94% được ghép hoặc gợi ý trúng đơn. Trong các bộ này, người ghi nhầm mã luôn có kèm tên trong nội dung. Đây là dữ liệu bịa, sao kê thật của bạn có thể cho tỉ lệ khác.

## Giới hạn

- Công cụ chỉ biết những gì ghi trên sao kê. Tiền có thật sự vào tài khoản hay không, hãy kiểm trong ứng dụng ngân hàng.
- Khách ghi nhầm mã của một đơn khác có cùng số tiền, mà nội dung không có tên hay số điện thoại, thì công cụ không thể biết.
- Mã đơn chỉ gồm bốn chữ số trở xuống dễ lẫn với số khác, nên phần lớn sẽ nằm ở “Cần xem lại”. Mã có chữ đứng trước như `DH1023` cho kết quả tốt nhất.
- Đây không phải phần mềm kế toán, không dùng để khai thuế.
- Chưa đọc được PDF, ảnh chụp và file `.xls` đời cũ. Mỗi bảng tối đa 20.000 dòng. File Excel nhiều trang tính chỉ đọc trang đầu.
- Các mẫu sao kê dùng để kiểm thử là do dự án tự dựng theo kiểu hay gặp, chưa thử với file thật của từng ngân hàng.

## Dữ liệu và riêng tư

- Mọi việc chạy trong trình duyệt. Trang không gửi gì ra mạng, không có tài khoản, không đếm lượt dùng.
- Sao kê, đơn hàng và kết quả không được lưu, trừ khi bạn bấm **Lưu trên máy này** hoặc **Sao lưu ra file**.
- Thứ duy nhất được nhớ khi bạn để dấu chọn ở bước đọc file là tên các cột và cột nào là gì.
- File xuất ra và file sao lưu chứa thông tin khách hàng. Hãy cất cẩn thận.

## Cho người viết code

```
index.html   khung trang
style.css    giao diện
core.js      đọc bảng, tìm cột, ghép, sửa tay, xuất. Không đụng tới DOM, chạy được trong Node
thread.js    hình học của sợi chỉ (SVG)
app.js       giao diện, chỉ vẽ phần đang nhìn thấy
data.js      dữ liệu mẫu
lib/         motion.js (chuyển động), xlsx-lite.js (đọc và ghi Excel)
test/        core.test.js, ui.test.js, gen.cjs (sinh dữ liệu nhiễu có đáp án)
```

```
npm install
npm test
npm run build
```

`npm run build` gộp tất cả thành `dist/doi-soat.html`. Dùng lại phần ghép trong dự án khác:

```js
const C = require('./core.js');
const d = C.detect(rows, 'statement');            // rows: mảng hai chiều các ô
const { items } = C.readStatement(rows, d);
const { groups } = C.match(items, orders);        // orders: kết quả của C.readOrders
```

## Cách dự án này có thể kiếm tiền

Không có gì bảo đảm thu nhập. Giấy phép MIT cho phép người khác chép và bán lại.

- Nhận cài đặt và chỉnh theo mẫu sao kê, mẫu đơn hàng riêng của từng cửa hàng.
- Làm thêm phần nối với phần mềm bán hàng mà khách đang dùng, tính theo việc.
- Bán một gói bổ sung tách riêng, ví dụ đối soát nhiều tài khoản cùng lúc hoặc báo cáo cuối tháng theo mẫu.
- Hướng dẫn nhân viên cửa hàng dùng và đặt quy tắc mã đơn để tỉ lệ tự khớp cao hơn.

## Giấy phép

MIT, xem `LICENSE`. Phông chữ Manrope và JetBrains Mono theo SIL Open Font License, bản giấy phép nằm trong thư mục `fonts/`. Khi phát triển có dùng jsdom (MIT) để kiểm thử, không đi kèm bản phát hành.

---

## English

Doi soat matches a bank statement with a list of orders, entirely in the browser. It is made for small Vietnamese online sellers who check transfers by eye.

Download `dist/doi-soat.html` and open it. It reads `.xlsx`, `.csv` or pasted tables, detects columns (junk rows, signed or split debit/credit columns, Vietnamese number formats), finds order codes inside messy transfer notes, and explains every match in one sentence. It handles one transfer for several orders, deposits, under and overpayment, duplicates and ambiguous amounts. An equal amount alone is never treated as a certain match.

Nothing is uploaded, and statement data is stored only if you press save. It cannot tell whether money really arrived beyond what the statement says, and it is not accounting software. The test statements are synthetic; no real bank files were used.

MIT licensed. Run `npm install`, `npm test`, `npm run build`.
