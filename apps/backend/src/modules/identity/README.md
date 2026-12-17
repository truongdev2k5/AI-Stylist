# Định danh, hồ sơ và quyền dữ liệu

Quản lý tài khoản, phiên, hồ sơ và đồng ý xử lý theo mục đích. Phân biệt thao tác tự phục vụ với quyền tra cứu, khóa hoặc mở khóa tài khoản của Quản trị viên.

- **Phạm vi** · UC01–UC06, Đăng ký, Quên mật khẩu và quản lý tài khoản người dùng.
- **Bảng liên quan** · `accounts`, `auth_sessions`, `user_profiles`, `consent_records`, `data_requests`.
- **Điểm cần kiểm thử** · UC05 và UC06 dùng chung UC02. Tách kiểm tra xác thực gần đây khỏi việc buộc người dùng đăng nhập lại.

[Quy ước các lớp](../../../README.md) · [Tra cứu Use Case và biểu đồ](../../../../../docs/use-cases/README.md) · [ERD V3](../../../../../docs/database/AI-Stylist-ERD-V3.pdf)


## Tổ chức mã đề xuất

UC01 và các nhánh Đăng ký, Quên mật khẩu dùng auth. UC02 kiểm tra xác thực gần đây. UC03 dùng profile, UC04 dùng consent, UC05–UC06 dùng data-requests. Quản trị viên tra cứu hoặc khóa tài khoản qua accounts.

[application/auth](application/auth/) · [application/profile](application/profile/) · [application/consent](application/consent/) · [application/data-requests](application/data-requests/) · [application/accounts](application/accounts/)

Các thư mục con của application giúp nhóm nghiệp vụ. Khi mới có một tệp xử lý, có thể đặt trực tiếp trong application. Quy tắc riêng ở domain/rules, giao diện kết nối ở ports, mã truy cập dữ liệu ở infrastructure/repositories. Thư mục tests dùng khi muốn đặt kiểm thử cạnh mô-đun.
