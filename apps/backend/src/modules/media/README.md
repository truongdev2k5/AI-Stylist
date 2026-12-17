# Ảnh trang phục

Tiếp nhận ảnh, theo dõi xử lý ảnh và trả thuộc tính đề xuất để Người dùng xác nhận.

- **Phạm vi** · Nhánh thêm từ ảnh của UC07.
- **Bảng liên quan** · `garment_images`.
- **Điểm cần kiểm thử** · Giữ thuộc tính đề xuất riêng với thuộc tính đã xác nhận. Nhập tay hoạt động độc lập với dịch vụ nhận diện.

[Quy ước các lớp](../../../README.md) · [Tra cứu Use Case và biểu đồ](../../../../../docs/use-cases/README.md) · [ERD V3](../../../../../docs/database/AI-Stylist-ERD-V3.pdf)


## Tổ chức mã đề xuất

Nhánh ảnh của UC07 dùng uploads để nhận tệp, recognition để đề xuất thuộc tính. Chỉ dùng dữ liệu đã xác nhận khi lưu món vào tủ.

[application/uploads](application/uploads/) · [application/recognition](application/recognition/)

Các thư mục con của application giúp nhóm nghiệp vụ. Khi mới có một tệp xử lý, có thể đặt trực tiếp trong application. Quy tắc riêng ở domain/rules, giao diện kết nối ở ports, mã truy cập dữ liệu ở infrastructure/repositories. Thư mục tests dùng khi muốn đặt kiểm thử cạnh mô-đun.
