# Tủ đồ cá nhân

Quản lý trang phục và dữ liệu đã được xác nhận trong tủ cá nhân.

- **Phạm vi** · UC07–UC14.
- **Bảng liên quan** · `wardrobes`, `garments`.
- **Điểm cần kiểm thử** · Tách khả dụng, lưu trữ và xóa mềm. Khi thực hiện UC10, chỉ sửa trang phục thuộc tài khoản hiện tại.

[Quy ước các lớp](../../../README.md) · [Tra cứu Use Case và biểu đồ](../../../../../docs/use-cases/README.md) · [ERD V3](../../../../../docs/database/AI-Stylist-ERD-V3.pdf)


## Tổ chức mã đề xuất

UC07–UC10 thêm, tra cứu, xem và sửa món ở garments. UC11 thay đổi khả dụng ở availability. UC12–UC14 lưu trữ, khôi phục và xóa mềm ở lifecycle.

[application/garments](application/garments/) · [application/availability](application/availability/) · [application/lifecycle](application/lifecycle/)

Các thư mục con của application giúp nhóm nghiệp vụ. Khi mới có một tệp xử lý, có thể đặt trực tiếp trong application. Quy tắc riêng ở domain/rules, giao diện kết nối ở ports, mã truy cập dữ liệu ở infrastructure/repositories. Thư mục tests dùng khi muốn đặt kiểm thử cạnh mô-đun.
