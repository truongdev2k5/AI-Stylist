# Web Người dùng · Tủ đồ

V6 đã có giao diện wardrobe, recommendation, feedback và profile. Các chức năng còn lại đang giữ chỗ. Chạy npm run dev từ gốc dự án.

| Thư mục dự kiến trong `src/features/` | Nghiệp vụ |
|---|---|
| `auth/` | Đăng nhập, Đăng ký, Quên mật khẩu |
| `profile/` | Quản lý hồ sơ và quyền dữ liệu |
| `wardrobe/` | Quản lý tủ đồ cá nhân |
| `recommendation/` | Gợi ý phối đồ |
| `feedback/` | Phản hồi và cá nhân hóa |

Chạy npm run test:ui để kiểm tra bản HTML bằng Chrome.


## Mở từng chức năng

- [auth](src/features/auth/README.md) · Đăng nhập, Đăng ký, Quên mật khẩu
- [profile](src/features/profile/README.md) · Hồ sơ, đồng ý xử lý, xuất và xóa dữ liệu
- [wardrobe](src/features/wardrobe/README.md) · Danh sách, chi tiết, thêm, sửa và trạng thái trang phục
- [recommendation](src/features/recommendation/README.md) · Yêu cầu, xem và tinh chỉnh bộ phối
- [feedback](src/features/feedback/README.md) · Chọn, bỏ qua, xác nhận đã mặc và quản lý cá nhân hóa

[Xem tài liệu UI/UX](../../docs/ui-ux/README.md)
