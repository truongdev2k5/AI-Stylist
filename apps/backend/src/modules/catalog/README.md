# Danh mục phối đồ

Quản lý loại trang phục và hoàn cảnh phối đồ trên trang quản trị.

- **Phạm vi** · Hai chức năng quản trị danh mục chưa được cấp mã.
- **Bảng liên quan** · `garment_types`, `occasions`.
- **Điểm cần kiểm thử** · Chỉ cho phép Quản trị viên thay đổi danh mục. Ghi lại thay đổi trong nhật ký quản trị.

[Quy ước các lớp](../../../README.md) · [Tra cứu Use Case và biểu đồ](../../../../../docs/use-cases/README.md) · [ERD V3](../../../../../docs/database/AI-Stylist-ERD-V3.pdf)


## Tổ chức mã đề xuất

Hai chức năng quản trị danh mục dùng garment-types cho loại trang phục và occasions cho hoàn cảnh phối đồ.

[application/garment-types](application/garment-types/) · [application/occasions](application/occasions/)

Các thư mục con của application giúp nhóm nghiệp vụ. Khi mới có một tệp xử lý, có thể đặt trực tiếp trong application. Quy tắc riêng ở domain/rules, giao diện kết nối ở ports, mã truy cập dữ liệu ở infrastructure/repositories. Thư mục tests dùng khi muốn đặt kiểm thử cạnh mô-đun.
