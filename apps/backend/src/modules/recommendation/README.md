# Gợi ý phối đồ

Lọc món theo điều kiện bắt buộc, sinh bộ ứng viên, xếp hạng và giải thích kết quả.

- **Phạm vi** · UC15–UC18.
- **Bảng liên quan** · `recommendations`, `outfits`, `outfit_items`.
- **Điểm cần kiểm thử** · Trả 1–3 bộ hợp lệ hoặc lý do rỗng. UC17 giữ các vị trí còn lại. UC18 tạo lại theo chỉ dẫn. Cả hai đều giữ bộ gốc.

[Quy ước các lớp](../../../README.md) · [Tra cứu Use Case và biểu đồ](../../../../../docs/use-cases/README.md) · [ERD V3](../../../../../docs/database/AI-Stylist-ERD-V3.pdf)


## Tổ chức mã đề xuất

UC15 tạo gợi ý ở generate. UC16 xem chi tiết ở details. UC17 đổi một món và UC18 tạo lại theo chỉ dẫn ở refine.

[application/generate](application/generate/) · [application/details](application/details/) · [application/refine](application/refine/)

Các thư mục con của application giúp nhóm nghiệp vụ. Khi mới có một tệp xử lý, có thể đặt trực tiếp trong application. Quy tắc riêng ở domain/rules, giao diện kết nối ở ports, mã truy cập dữ liệu ở infrastructure/repositories. Thư mục tests dùng khi muốn đặt kiểm thử cạnh mô-đun.
