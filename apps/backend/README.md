# Backend · API và tác vụ nền

Cấu trúc đề xuất cho Node.js, TypeScript và Hono. Dùng chung mã nghiệp vụ giữa tiến trình API và tiến trình nền. Mỗi mô-đun chịu trách nhiệm cho một nhóm dữ liệu.

| Mô-đun | Nghiệp vụ | Các bảng liên quan |
|---|---|---|
| [identity](src/modules/identity/README.md) | Định danh, hồ sơ và quyền dữ liệu | `accounts`, `auth_sessions`, `user_profiles`, `consent_records`, `data_requests` |
| [media](src/modules/media/README.md) | Ảnh trang phục | `garment_images` |
| [wardrobe](src/modules/wardrobe/README.md) | Tủ đồ cá nhân | `wardrobes`, `garments` |
| [context](src/modules/context/README.md) | Ngữ cảnh gợi ý | `context_snapshots` |
| [recommendation](src/modules/recommendation/README.md) | Gợi ý phối đồ | `recommendations`, `outfits`, `outfit_items` |
| [feedback](src/modules/feedback/README.md) | Phản hồi và cá nhân hóa | `outfit_decisions`, `wear_logs`, `feedback`, `blocked_choices`, `preference_profiles` |
| [catalog](src/modules/catalog/README.md) | Danh mục phối đồ | `garment_types`, `occasions` |

Bảng thứ 20, `admin_audit_logs`, ghi nhận thao tác quản trị đối với tài khoản và danh mục. Lược đồ V3 sử dụng trigger để ghi các sự kiện này. Khi triển khai API, tránh ghi cùng sự kiện lần thứ hai.

## Nơi đặt mã trong từng mô-đun

| Thư mục | Vai trò | Ví dụ cho UC07 – Thêm trang phục |
|---|---|---|
| `presentation/` | Tiếp nhận yêu cầu HTTP và kiểm tra dữ liệu đầu vào | `wardrobe.routes.ts` |
| `application/` | Điều phối từng Use Case | `garments/add-garment.ts` |
| `domain/` | Quy tắc và đối tượng nghiệp vụ | `garment.rules.ts` |
| `ports/` | Giao diện truy cập dữ liệu hoặc dịch vụ | `garment.repository.ts` |
| `infrastructure/` | Hiện thực giao diện riêng của mô-đun | `postgres-garment.repository.ts` |

Ví dụ trên là tên tệp dự kiến. Khi phát triển, chỉ tạo tệp có nhiệm vụ cụ thể.

## Phần dùng chung

- `src/infrastructure/` chứa kết nối cơ sở dữ liệu, xác thực, lưu ảnh và các bộ chuyển đổi dịch vụ AI dùng cho nhiều mô-đun.
- `src/config/` đọc cấu hình. `src/shared/` giữ tiện ích kỹ thuật dùng chung.
- `src/workers/` tiếp nhận công việc chạy nền và gọi lại các hàm nghiệp vụ có sẵn.
- `tests/unit/` kiểm tra quy tắc riêng lẻ. `tests/integration/` kiểm tra các mô-đun với hạ tầng.

[Bảng UC01–UC24](../../docs/use-cases/README.md) · [Cơ sở dữ liệu](../../database/README.md) · [Trang chính](../../README.md)


[Gemini API Free Tier](src/infrastructure/ai/README.md) · [Cấu trúc từng mô-đun](../../docs/architecture/CAU-TRUC-THU-MUC-AI-STYLIST.md)
