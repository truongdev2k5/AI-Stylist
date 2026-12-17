# AI Stylist · Rà soát 10 điểm kỹ thuật
Ngày 16/12/2026 · Bản tích hợp thử nghiệm kế thừa V9.1 · Windows x64, Node.js 24

Bản gốc V9.1 vẫn là mốc chính thức. Thư mục này được tách từ ZIP V9.1. Chạy chế độ API để sử dụng các thay đổi. Chế độ demo tiếp tục dùng dữ liệu giả trong trình duyệt. Không chuyển tài khoản, mật khẩu, ảnh hay lịch sử demo sang máy chủ.

## Kết quả theo mục 6

| Điểm | Thay đổi trong bản tích hợp | Bằng chứng và giới hạn |
|---|---|---|
| 1. Trạng thái | Lưu tên trạng thái trong garments.attributes.wearState, dùng available để lọc. Tách archived_at và deleted_at. Bản ghi cũ không khả dụng, thiếu lý do sẽ hiện “Tạm không dùng”. | Đã thử đủ bốn trạng thái và kiểm tra tập món có thể phối. Không sửa SQL. |
| 2. Dữ liệu trình duyệt | Chế độ API đọc và ghi tài khoản, hồ sơ, tủ đồ, danh mục, phản hồi qua Hono. Chế độ demo vẫn chạy độc lập. | Chrome đã thử tải lại, lưu lựa chọn và đăng xuất. localStorage và sessionStorage đều trống trong bài thử API. |
| 3. Phiên | Ghép auth_issuer và auth_subject với accounts, tạo auth_sessions và dùng cookie HttpOnly, SameSite Strict. Kiểm tra tài khoản và vai trò trên máy chủ. | Đã thử khóa đồng thời hai phiên, mở khóa không làm sống lại phiên cũ. Nhà cung cấp được mô phỏng. Phiên nội bộ tối đa một giờ và không dài hơn expires_in lúc đăng nhập. Chưa đồng bộ các lần thu hồi do bên ngoài tự thực hiện. |
| 4. OTP | Supabase Auth qua AuthPort. Gửi email, xác nhận sáu số, nhập mật khẩu mới hai lần. API không trả mã cho giao diện. | Đã thử sai, quá lượt, hết hạn, gửi lại quá sớm, tái sử dụng và thu hồi phiên. Chưa gửi thư thật. Trạng thái xác minh tạm ở bộ nhớ một tiến trình, khởi động lại phải gửi mã mới. |
| 5. Danh mục | Dùng UUID V3, giữ ID khi đổi tên. Lưu nhóm phối gốc bằng dòng [stylist-base:…] trong description, giữ phần mô tả khác. | Đã kiểm tra đổi tên, xung đột, nhật ký. Đây là quy ước thử nghiệm. Nếu có dữ liệu cũ cần đối chiếu nhóm gốc trước khi sử dụng. |
| 6. Ảnh | Kiểm tra JPEG, PNG, WebP tối đa 1 MiB, giới hạn điểm ảnh, chuyển WebP. Ảnh lưu riêng ngoài thư mục web hoặc qua R2. Máy chủ kiểm tra chủ sở hữu. | Đã kiểm tra ảnh sai, truy cập chéo, sau xóa mềm và lưu tệp cục bộ. R2 dùng dịch vụ mô phỏng. Chưa có chính sách dọn vĩnh viễn ảnh cũ. |
| 7. Nhật ký | API đặt mã quản trị trong giao dịch. Trigger V3 là nơi ghi nhật ký. | Đã đếm chính xác nhật ký khi tạo, sửa danh mục, khóa và mở khóa. |
| 8. Lịch sử | Khi chọn hoặc bỏ qua, API kiểm tra món, chủ sở hữu, phiên bản, điều kiện và nhóm phối. Trigger chụp dữ liệu món. | Đã thử đổi tên và xóa món, tên cũ trong lịch sử vẫn giữ. Chỉ chụp bộ đã tương tác, không lưu toàn bộ các bộ từng hiển thị. Rank 1 và score 0 là giá trị của bản ghi đơn, không dùng đánh giá mô hình. Ảnh minh họa có thể là ảnh hiện tại. |
| 9. PostgreSQL | Có postgres.js, lệnh khởi tạo có kiểm tra CSDL trống, lệnh thử riêng và /api/health/db. | PGlite đạt. Chưa xác minh máy chủ PostgreSQL. Không phát hiện postgres.exe, kết nối 127.0.0.1 cổng 5432 bị từ chối, Docker chưa chạy và không có TEST_DATABASE_URL. |
| 10. Gemini | Đã sửa ghi chú gây nhầm lẫn. Chưa chọn mô hình, không gọi dịch vụ AI hay gửi ảnh đến AI. | Gợi ý dựa trên quy tắc V9.1. Cần quyết định riêng về mô hình, quyền dữ liệu và chi phí. |

## Kiểm thử thực hiện

- TypeScript strict cho Web và Backend, build Vite chế độ API và demo đều đạt.
- Bộ kiểm tra ban đầu đạt 5/5 kiểm thử logic, 2 lượt SQL trên PGlite có hoàn tác, 5 nhóm giao diện và quản trị qua HTTP lẫn HTML. Tăng thời gian chờ tải trang quản trị khi Vite biên dịch lần đầu.
- Node báo 11/11 mục đạt trong bộ mới, gồm một nhóm cha, tám bài API và hai bài lưu trữ. Có bài kiểm thử Chrome riêng dùng Hono, PGlite, xác thực giả lập, dữ liệu giả.
- Tệp SQL khởi tạo giữ nguyên SHA-256 86ACC07DADB196CCD7DA1B1C280C602FB9E7BAC0A1030AD2736989273FAD4B2E.
- Xem nhật ký trong docs/qa/integration. Phản hồi 401 đầu tiên của /api/session là dự kiến trước đăng nhập.

## Cách chạy trên Windows x64

Từ thư mục gốc sau giải nén, cần Node.js 24, npm và Chrome. Tệp khóa Backend đã kiểm tra trên Windows x64. Cần kết nối npm hoặc bộ nhớ đệm đủ gói. Các gói đã dùng lấy từ bộ nhớ đệm tại máy, chưa kiểm tra bản vá mới qua mạng. Chỉ dùng môi trường phát triển cục bộ.

```powershell
npm.cmd ci
npm.cmd --prefix apps/backend ci
npm.cmd test
npm.cmd run build:api
npm.cmd --prefix apps/backend test
npm.cmd --prefix apps/backend run test:browser
```

Lệnh cuối chạy máy chủ kiểm thử tạm ở 127.0.0.1 cổng 32491 và tự đóng. Dữ liệu xác thực giả chỉ có trong tests. Để chạy lại giao diện demo V9.1 dùng npm.cmd run dev. Để kiểm thử demo chạy npm.cmd run preview:html, npm.cmd run test:ui và npm.cmd run test:admin theo thứ tự.

## Cấu hình dịch vụ thật trên môi trường thử nghiệm

1. Sao chép apps/backend/.env.example thành apps/backend/.env trên máy cá nhân. Không đưa khóa vào Frontend, ZIP, Git hoặc nội dung trò chuyện.
2. Cần hai PostgreSQL trống, độc lập. Đặt TEST_DATABASE_URL cho CSDL có tên kết thúc bằng _test và DATABASE_URL cho CSDL ứng dụng thử nghiệm. Tài khoản khởi tạo cần quyền tạo schema. Lệnh thử giữ lại schema sau khi hoàn tác dữ liệu, mỗi lượt chạy mới cần CSDL trống khác. Không sử dụng trên CSDL đang có dữ liệu.
3. Đặt SUPABASE_URL và SUPABASE_PUBLISHABLE_KEY. Cấu hình mẫu email khôi phục của Supabase với {{ .Token }}, mã 6 số, thời hạn 5 phút. Kiểm tra cấu hình gửi thư, xác nhận đăng ký, hạn mức và địa chỉ nhận thử. Các mốc 5 phút, 60 giây, 5 lần sai đang kế thừa bản thử.
4. Để tạo dữ liệu ban đầu, chỉ định INITIAL_ADMIN_SUBJECT bằng UUID của tài khoản quản trị đã xác minh trong Supabase và INITIAL_ADMIN_EMAIL tương ứng. Lệnh init:pg chỉ dành cho CSDL mới, tạo schema, tài khoản quản trị và danh mục ban đầu. Không chạy lại khi đã có ai_stylist. Nếu bước nạp ban đầu lỗi sau khi SQL đã tạo schema, giữ nguyên dữ liệu để kiểm tra.
5. STORAGE_DRIVER=local lưu ảnh WebP trong .ai-stylist-private/photos thuộc thư mục người dùng máy chủ. Muốn thử R2, dùng bucket riêng tư, đặt STORAGE_DRIVER=r2 và ba biến R2 trong tệp mẫu. Khóa API Cloudflare cần quyền thao tác đối tượng trên bucket phù hợp. Không bật truy cập công khai.
6. Sau khi kiểm tra các biến, chạy lần lượt và chỉ tiếp tục nếu lệnh trước thành công.

```powershell
npm.cmd --prefix apps/backend run test:pg
npm.cmd --prefix apps/backend run init:pg
npm.cmd --prefix apps/backend start
```

Mở http://127.0.0.1:3210 và kiểm tra /api/health cùng /api/health/db. Đăng nhập thử bằng hai trình duyệt độc lập. Kiểm tra email đến hộp thư, đặt lại mật khẩu, khóa và mở khóa, đổi tên danh mục, lưu ảnh và đọc lại sau khởi động lại máy chủ.

## Phạm vi chưa nghiệm thu

Chưa chạy với PostgreSQL máy chủ, Supabase hay R2 thật. Chưa áp dụng Drizzle ORM hoặc chốt quy trình migration. Chưa có tác vụ xuất và xóa dữ liệu hoàn chỉnh. Nếu quá thời hạn xác thực gần đây, cần đăng nhập lại. Gợi ý và xếp hạng chạy trên trình duyệt, cần kiểm thử tải đồng thời, rà soát bảo mật, chính sách ảnh, quyền truy cập và xác nhận lại trên môi trường đích trước khi dùng dữ liệu cá nhân thật.

Tham khảo [Supabase Auth](https://github.com/supabase/auth), [mẫu email](https://supabase.com/docs/guides/auth/auth-email-templates), [Hono Node](https://github.com/honojs/node-server), [postgres.js](https://github.com/porsager/postgres), [Cloudflare R2 Objects](https://developers.cloudflare.com/api/r2/objects/).
