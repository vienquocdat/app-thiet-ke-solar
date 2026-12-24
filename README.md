# App thiết kế & báo giá điện mặt trời – HDT SOLAR

Web app tĩnh (HTML/CSS/JS), chạy trên điện thoại và máy tính.

**Mở app:** https://vienquocdat.github.io/app-thiet-ke-solar/

Lưu ý: kho này công khai. Không điền giá bán vào `du-lieu/` nếu không muốn người ngoài xem được; nhập giá trong màn hình Cài đặt của app (chỉ lưu trên máy đang dùng). Ảnh khảo sát của khách không đưa lên kho.

## Mở app trên máy tính để thử
Trình duyệt không cho đọc các file số liệu khi bấm đúp vào `index.html`, nên cần một máy chủ tạm:

```
cd app-thiet-ke
python3 -m http.server 8000
```
Rồi mở http://localhost:8000

## Số liệu (giá, thiết bị, giá điện, giờ nắng, hằng số)
- Nằm trong thư mục `du-lieu/*.json`. Không viết cứng trong code.
- Ô chưa có số liệu ghi `[CẦN ĐIỀN]`, app hiện chữ đỏ.
- Sửa trong màn hình **Cài đặt** thì chỉ lưu trên máy đang dùng. Muốn áp dụng cho mọi máy: bấm **Xuất file**, chép file đó đè vào `du-lieu/`, rồi đưa lên GitHub.

## Dữ liệu hồ sơ khách
- Lưu ngay trong trình duyệt của máy đang dùng (kể cả ảnh).
- Dùng **Sao lưu tất cả** / **Nhập file sao lưu** để giữ an toàn hoặc chuyển giữa điện thoại và máy tính.

## Kiểm thử
`mau-thu/nha-B.json` là hồ sơ mẫu nhà B, nạp bằng nút **Nạp hồ sơ mẫu nhà B** ở cuối trang danh sách. Nút này chỉ hiện khi mở app kèm `?dev=1` (ví dụ `http://localhost:8000/?dev=1`).

## Khi cập nhật app
Tăng số `?v=` trong `index.html` (ví dụ `?v=4` → `?v=5`) để điện thoại tải bản mới, không dùng bản cũ đã lưu tạm.

## Báo giá nhanh HDT SOLAR

Mở `bao-gia-nhanh.html` từ nút Báo giá nhanh. Trang tĩnh dùng dữ liệu minh họa. Chọn **Mở bảng giá Google** để chạy giao diện qua Apps Script bằng tài khoản đang truy cập, hoặc **Đọc Excel** để đọc bản .xlsx nội bộ ngay trong trình duyệt. Dữ liệu nhập chỉ dùng trong phiên. Khi đổi nguồn hoặc tải lại bảng, các phương án so sánh được xóa.

- NGUON cột E ghi ngày xác nhận kỳ giá. Thiếu ngày hoặc quá hạn sẽ hiện cảnh báo. Nếu đặt thời hạn trong CAU_HINH, dùng ô kiểu ngày.
- THIET_BI cột L bật hoặc tắt mã. DAT cột H và giá theo tấm dùng tự động khi chỉ có một mức. Với nhiều mức trong GIA_NHAP, mỗi mã chỉ duyệt một mức mua tại một thời điểm. Chọn đúng mức theo điều kiện nhà cung cấp. THIET_BI cần xác minh mã, pha và thông số trước khi chọn Đã xác minh.
- TU_DIEN cần đúng pha, giá theo bộ và trạng thái Duyệt. Thiếu cặp Hybrid trong TUONG_THICH chỉ cho dự toán kèm cảnh báo. Khi có dòng tương thích cần đúng cặp mã, số bộ tối thiểu/tối đa và trạng thái Tương thích. Cặp có phụ kiện bắt buộc chưa được tính nên bị chặn.
- Nhập tỷ lệ theo định dạng phần trăm của CONG_GIA, kể cả 0%. Đơn giá THI_CONG theo kWp và km một chiều. Giá chỉnh trực tiếp là giá bán trọn hạng mục.
- Chỉ dùng nội bộ với người được phép xem vốn. Không đưa bảng giá, hồ sơ hoặc tài khoản lên GitHub. Chế độ khách xem chỉ ẩn thông tin trên giao diện.

## Xuất báo giá HDT

Chọn Lập báo giá HDT ở kết quả hoặc Xuất cạnh phương án so sánh. Khi thiếu giá, bản nháp không hiển thị tổng thanh toán. Chế độ thử luôn có nhãn minh họa. PDF một trang A4 và ảnh PNG lấy cùng bản xem trước. Excel có một trang tính, không mang theo bảng giá vốn. Đổi cấu hình trong app trước khi xuất để cập nhật đồng thời phần tóm tắt và chi tiết.

Lưu trên máy dùng bộ nhớ trình duyệt theo địa chỉ trang. Lưu theo tài khoản dùng UserProperties riêng của Google Apps Script. Mỗi lần lưu cùng số báo giá sẽ cập nhật bản đó. Chưa ghi vào lịch sử chung Google Sheets. Tải bản sao nếu cần lưu hồ sơ lâu dài.
