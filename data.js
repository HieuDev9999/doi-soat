/* data.js: dữ liệu mẫu. Mọi tên, số điện thoại, giao dịch đều bịa. Để ở dạng bảng thô như file thật nên đi đúng con đường đọc file. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.DoiSoatSample = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const T = (d, time, ref, no, co, text) => [`${d}/12/2026 ${time}`, 'FT2612' + ref, no, co, text];
  const statement = [
    ['NGÂN HÀNG MẪU, DỮ LIỆU BỊA ĐỂ XEM THỬ'], ['SAO KÊ TÀI KHOẢN'], ['Số tài khoản: 0000000000', '', '', 'Loại tiền: VND'], ['Từ ngày 01/12/2026 đến ngày 07/12/2026'], [],
    ['Ngày giao dịch', 'Số tham chiếu', 'Ghi nợ', 'Ghi có', 'Nội dung giao dịch'],
    T('07', '20:41', '071', '', '150,000', 'DH1037 ngo thu vy ck'),
    T('07', '18:05', '070', '', '199,000', 'chuyen tien ao'),
    T('07', '09:12', '069', '', '500,000', 'NGUYEN HOANG SON tra tien an trua'),
    T('06', '21:30', '068', '', '320,000', 'CKDH1033aMinh'),
    T('06', '19:22', '067', '', '610,000', 'MBVCB.6120045187.DH1034.CT tu 0000000001 HOANG NGOC LINH toi 0000000000'),
    T('06', '11:03', '066', '275,000', '', 'Hoan tien DH1035 khach doi y'),
    T('05', '22:10', '065', '', '750,000', 'TRAN VAN HAI chuyen not dh1019'),
    T('05', '16:48', '064', '', '450,000', 'dh1029 nguyen van toan'),
    T('05', '16:45', '063', '', '450,000', 'DH1029 NGUYEN VAN TOAN chuyen tien'),
    T('05', '10:20', '062', '', '230,000', 'MBVCB.6117720934.DH1031.CT tu 0000000002 toi 0000000000'),
    T('04', '20:15', '061', '', '275,000', 'Phuong thanh toan don DH-1035'),
    T('04', '14:37', '060', '', '350,000', 'DH1028 do bao khanh'),
    T('04', '08:59', '059', '', '540,000', 'NGO THANH BINH chuyen tien'),
    T('04', '08:02', '058', '45,000', '', 'Phi giao hang thang 12'),
    T('03', '19:44', '057', '', '590,000', 'Pham Minh Duc tt DH1021 va DH1022'),
    T('03', '12:30', '056', '', '760,000', 'sdt 0900 000 125 mua giay'),
    T('03', '07:55', '055', '', '505,000', 'Bùi Minh Quân đơn 1036'),
    T('02', '21:18', '054', '', '420,000', 'dh 10 20 chi Ha nha'),
    T('02', '09:40', '053', '', '500,000', 'dh1019 coc truoc'),
    T('01', '17:26', '052', '', '350,000', 'Mai Anh ck don hang DH1018'),
    T('01', '00:05', '051', '', '12,480', 'Lai tien gui thang 11'),
    ['Tổng cộng', '', '320,000', '7,961,480', ''], ['Chứng từ này là dữ liệu mẫu, không có giá trị.'],
  ];
  const O = (n, d, name, amount) => ['DH' + n, `${d}/2026`, name, '0900 000 1' + String(n).slice(-2), amount];
  const orders = [
    ['Mã đơn', 'Ngày đặt', 'Khách hàng', 'Số điện thoại', 'Tổng tiền'],
    O(1018, '30/11', 'Nguyễn Thị Mai Anh', '350.000'), O(1019, '30/11', 'Trần Văn Hải', '1.250.000'), O(1020, '01/12', 'Lê Thu Hà', '420.000'), O(1021, '01/12', 'Phạm Minh Đức', '280.000'), O(1022, '02/12', 'Phạm Minh Đức', '310.000'),
    O(1023, '02/12', 'Vũ Ngọc Lan', '199.000'), O(1024, '05/12', 'Đặng Hải Yến', '199.000'), O(1025, '02/12', 'Hoàng Quốc Bảo', '760.000'), O(1026, '06/12', 'Bùi Thu Trang', '199.000'), O(1027, '03/12', 'Ngô Thanh Bình', '540.000'),
    O(1028, '03/12', 'Đỗ Bảo Khánh', '380.000'), O(1029, '04/12', 'Nguyễn Văn Toàn', '450.000'), O(1030, '04/12', 'Lê Thị Thảo', '890.000'), O(1031, '04/12', 'Trần Thu Giang', '230.000'), O(1032, '05/12', 'Phạm Hải Nam', '1.480.000'),
    O(1033, '05/12', 'Vũ Đức Minh', '320.000'), O(1034, '05/12', 'Hoàng Ngọc Linh', '610.000'), O(1035, '03/12', 'Đặng Thị Phương', '275.000'), O(1036, '02/12', 'Bùi Minh Quân', '505.000'), O(1037, '06/12', 'Ngô Thu Vy', '150.000'),
  ];
  return { statement, orders };
});
