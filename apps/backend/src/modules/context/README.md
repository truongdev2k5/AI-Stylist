# Ngữ cảnh gợi ý

Chuẩn bị bản chụp ngữ cảnh gồm hoàn cảnh, dữ liệu tủ, sở thích và phiên bản chính sách tại lúc yêu cầu.

- **Phạm vi** · Phối hợp với Gợi ý phối đồ ở UC15, UC17 và UC18.
- **Bảng liên quan** · `context_snapshots`.
- **Điểm cần kiểm thử** · Giữ nguyên bản chụp cũ sau khi người dùng cập nhật tủ hoặc sở thích.

[Quy ước các lớp](../../../README.md) · [Tra cứu Use Case và biểu đồ](../../../../../docs/use-cases/README.md) · [ERD V3](../../../../../docs/database/AI-Stylist-ERD-V3.pdf)


## Tổ chức mã đề xuất

Cung cấp bản chụp tủ đồ, sở thích, ngữ cảnh và phiên bản chính sách cho UC15, UC17 và UC18.

[application/snapshots](application/snapshots/)

Các thư mục con của application giúp nhóm nghiệp vụ. Khi mới có một tệp xử lý, có thể đặt trực tiếp trong application. Quy tắc riêng ở domain/rules, giao diện kết nối ở ports, mã truy cập dữ liệu ở infrastructure/repositories. Thư mục tests dùng khi muốn đặt kiểm thử cạnh mô-đun.
