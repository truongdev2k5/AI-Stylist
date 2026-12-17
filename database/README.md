# PostgreSQL · Cấu trúc V3

| Tệp hoặc thư mục | Cách sử dụng |
|---|---|
| [AI-Stylist-PostgreSQL.sql](migrations/AI-Stylist-PostgreSQL.sql) | Lược đồ khởi tạo gồm 20 bảng, 130 cột và 23 khóa ngoại. Chạy một lần trên cơ sở dữ liệu trống khi cần tạo lược đồ. |
| [AI-Stylist-Kiem-thu.sql](tests/AI-Stylist-Kiem-thu.sql) | Bộ kiểm thử hiện có. Tạo dữ liệu thử trong giao dịch rồi hoàn tác. |
| `seeds/` | Dành cho dữ liệu mẫu khi phát triển. |
| [AI-Stylist-Thiet-ke-CSDL-V3.docx](../docs/database/AI-Stylist-Thiet-ke-CSDL-V3.docx) | Từ điển dữ liệu và giải thích ràng buộc. |
| [AI-Stylist-ERD-V3.pdf](../docs/database/AI-Stylist-ERD-V3.pdf) | Sơ đồ quan hệ giữa các bảng. |

## Kiểm tra cục bộ

Từ thư mục gốc `ai-stylist-v3`, chạy `npm ci` một lần sau khi giải nén, sau đó chạy `npm run test:db`. Tập lệnh dùng PGlite trong bộ nhớ, tạo một cơ sở dữ liệu riêng, kiểm tra các số liệu của V3, chạy bộ SQL hai lần và kiểm tra bảng tài khoản trống sau mỗi lần hoàn tác.

Bước này không dùng biến `DATABASE_URL`. Khi chuyển sang PostgreSQL máy chủ, hãy kiểm thử lại trên môi trường thử nghiệm riêng. Khi thêm thay đổi lược đồ sau V3, lưu thành tệp mới và điều chỉnh kiểm thử tương ứng.

## Thứ tự tủ đồ

[Migration 002](migrations/002-wardrobe-order.sql) thêm `garments.created_at` để thứ tự không đổi khi sửa hoặc bật/tắt yêu thích. Món mới đứng đầu. Với dữ liệu V3, migration lấy `updated_at` hiện có làm mốc ban đầu để giữ thứ tự đang hiển thị. Thời điểm thêm thực tế của dữ liệu cũ không có trong V3.

Sau khi sao lưu, chạy `npm.cmd run migrate:wardrobe-order` trong `apps/backend` bằng tài khoản sở hữu bảng. Chạy lại migration không thay đổi dữ liệu đã chuyển. Khởi động lại Backend sau khi áp dụng.
