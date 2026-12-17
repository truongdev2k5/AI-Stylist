# Web Quản trị viên

Dự kiến dùng React, TypeScript và Vite. Thư mục này chuẩn bị cho ba nhóm chức năng.

| Thư mục | Chức năng |
|---|---|
| `src/features/auth/` | Đăng nhập, kiểm tra vai trò và phiên |
| `src/features/users/` | Tra cứu, xem trạng thái, khóa hoặc mở khóa tài khoản người dùng |
| `src/features/catalog/` | Quản lý loại trang phục và hoàn cảnh phối đồ |

Đặt cấu hình định tuyến ở `src/app/`, các thành phần và chức năng dùng chung ở `src/shared/`. Backend kiểm tra quyền quản trị trên từng yêu cầu. Hai vai trò cùng dùng nghiệp vụ đăng nhập của mô-đun `identity`.

[Tra cứu nghiệp vụ và biểu đồ](../../docs/use-cases/README.md)


## Mở từng chức năng

- [auth](src/features/auth/README.md) · Đăng nhập Quản trị viên
- [users](src/features/users/README.md) · Tra cứu, trạng thái, khóa và mở khóa tài khoản
- [catalog](src/features/catalog/README.md) · Quản lý loại trang phục và hoàn cảnh phối đồ

[Xem tài liệu UI/UX](../../docs/ui-ux/README.md)
