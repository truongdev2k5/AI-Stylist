# Phản hồi và cá nhân hóa

Ghi nhận quyết định, lịch sử mặc, phản hồi và lựa chọn bị chặn. Quản lý phiên bản sở thích suy ra.

- **Phạm vi** · UC19–UC24.
- **Bảng liên quan** · `outfit_decisions`, `wear_logs`, `feedback`, `blocked_choices`, `preference_profiles`.
- **Điểm cần kiểm thử** · Chọn bộ khác xác nhận đã mặc. Việc đặt lại sở thích suy ra giữ nguyên các lựa chọn bị chặn.

[Quy ước các lớp](../../../README.md) · [Tra cứu Use Case và biểu đồ](../../../../../docs/use-cases/README.md) · [ERD V3](../../../../../docs/database/AI-Stylist-ERD-V3.pdf)


## Tổ chức mã đề xuất

UC19–UC20 ghi lựa chọn ở decisions. UC21 xác nhận đã mặc ở wear. UC22 ghi nhận đánh giá ở feedback. UC23 dùng blocks. UC24 đặt lại sở thích suy ra ở preferences.

[application/decisions](application/decisions/) · [application/wear](application/wear/) · [application/feedback](application/feedback/) · [application/blocks](application/blocks/) · [application/preferences](application/preferences/)

Các thư mục con của application giúp nhóm nghiệp vụ. Khi mới có một tệp xử lý, có thể đặt trực tiếp trong application. Quy tắc riêng ở domain/rules, giao diện kết nối ở ports, mã truy cập dữ liệu ở infrastructure/repositories. Thư mục tests dùng khi muốn đặt kiểm thử cạnh mô-đun.
