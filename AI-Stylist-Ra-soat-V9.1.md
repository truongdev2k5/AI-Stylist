# AI Stylist · Rà soát frontend V9 → V9.1

Ngày 16/12/2026 · Phạm vi gồm 7 nhóm chức năng, 24 UC người dùng và 2 nhóm quản trị.

**Kết luận** — Có thể bắt đầu tích hợp backend cho tài khoản và phiên. Chỉ dùng dữ liệu giả để trình diễn. OTP hiện trên giao diện, quyền quản trị và dữ liệu nằm trên trình duyệt. Thử nghiệm hai tab chỉ chứng minh hành vi trong cùng trình duyệt và địa chỉ.

## Cơ sở đối chiếu

Dùng bảng mã trong docs/use-cases/README.md và các luồng hoạt động 01–14 của đồ án. Đăng ký, quên mật khẩu thuộc nhóm đăng nhập. Dùng quyết định OTP mới của chủ dự án. Giữ số trình tự 28–32 cho quản trị, không gán thêm mã UC. Tài liệu v0.6 có cách đánh số khác. Chuong123.docx là mẫu về tuyển dụng nên không dùng nghiệp vụ trong đó làm tiêu chí nghiệm thu.

## Ba điểm đã sửa

| Phạm vi | V9 | V9.1 và cách kiểm tra |
|---|---|---|
| UC10–11 | Lưu sửa xong đóng hộp thoại | Đổi tên và chọn Đang giặt, nhấn Lưu món đồ. Hộp thoại chi tiết hiển thị cả hai thay đổi. Lưu trữ, xóa và khôi phục vẫn đóng hộp thoại. |
| UC03 | Mọi hồ sơ đều ghi Tài khoản demo | Hồ sơ đăng ký ghi Tài khoản cục bộ. Vào tủ mẫu vẫn ghi Tài khoản demo. |
| UC23 | Tên truy cập của nút Bỏ chặn dùng tên lúc chặn | Dùng chung tên hiện tại cho nội dung và nhãn đọc màn hình. Đã rà mã và thử bỏ chặn thông thường. Chưa kiểm tra riêng bằng trình đọc màn hình. |

## Đối chiếu theo luồng

Các nhận xét dưới đây dựa trên đọc mã và các kịch bản tự động theo nhóm. Mỗi dòng mô tả phạm vi đã có và giới hạn. Chưa kiểm thử độc lập mọi ngoại lệ của từng UC.

| Mã | Nghiệp vụ | V9.1 và phần còn thiếu |
|---|---|---|
| UC01 | Đăng nhập | Có đăng ký, kiểm tra mật khẩu, điều hướng, đăng xuất có xác nhận. OTP 6 số hiển thị tại chỗ. Tủ mẫu vẫn mở cho khách. |
| UC02 | Kiểm tra xác thực gần đây | Nút xác thực mô phỏng có hiệu lực 10 phút. Chưa kiểm chứng danh tính. |
| UC03 | Cập nhật hồ sơ | Tên và phong cách lưu theo tài khoản. Nhãn đã sửa. |
| UC04 | Đồng ý xử lý dữ liệu | Hai quyền riêng. Cá nhân hóa tác động xếp hạng. Phân tích ảnh mới ghi nhận quyền. |
| UC05 | Yêu cầu xuất | Lưu yêu cầu và thông báo tiếp nhận cục bộ. Chưa có tệp xuất. |
| UC06 | Yêu cầu xóa | Lưu yêu cầu cục bộ. Chưa thực thi xóa dữ liệu cá nhân. |
| UC07 | Thêm trang phục | Nhập tay và đính kèm ảnh tối đa 1 MB. Thiếu nhận diện ảnh, đề xuất và duyệt thuộc tính AI. |
| UC08 | Tra cứu | Tìm không dấu, lọc loại và trạng thái, có kết quả rỗng. |
| UC09 | Xem chi tiết | Mở thẻ xem thông tin và thao tác. Kiểm tra chủ sở hữu phía máy chủ còn thiếu. |
| UC10 | Sửa | Hiện lại chi tiết đã lưu. Có kiểm tra trường bắt buộc. |
| UC11 | Đổi trạng thái | Chỉnh trong form Sửa. Chỉ đồ sẵn sàng mới được gợi ý. |
| UC12 | Lưu trữ | Chuyển vào kho và loại khỏi gợi ý. |
| UC13 | Khôi phục | Đưa về tủ, vẫn xét trạng thái khi phối. |
| UC14 | Xóa | Xác nhận và xóa mềm. Ảnh vẫn có thể chiếm bộ nhớ. |
| UC15 | Gợi ý | Lọc và xếp hạng theo quy tắc, tối đa ba bộ. Có lý do khi rỗng. Chưa chạy mô hình AI. |
| UC16 | Chi tiết bộ phối | Hiển thị món và giải thích theo quy tắc. |
| UC17 | Đổi một món | Tìm món cùng nhóm và đủ điều kiện. |
| UC18 | Tạo lại | Dùng chỉ dẫn có sẵn, chưa xử lý văn bản tự do. |
| UC19 | Chọn bộ | Lưu lựa chọn riêng với việc xác nhận đã mặc. |
| UC20 | Bỏ qua | Ghi sự kiện, loại khỏi kết quả hiện tại. |
| UC21 | Đã mặc | Chỉ hiện xác nhận cho bộ đã chọn, lưu thời điểm. |
| UC22 | Phản hồi | Thích hoặc không thích, cho phép đổi đánh giá. |
| UC23 | Chặn | Chặn và bỏ chặn món hoặc nhóm. Đã sửa nhãn truy cập. |
| UC24 | Đặt lại cá nhân hóa | Bỏ ảnh hưởng tín hiệu cũ, giữ lịch sử và lựa chọn chặn. |
| Trình tự 28–30 | Quản lý tài khoản | Tìm, lọc, khóa và mở khóa. Lịch sử và hiệu lực khóa chỉ trong môi trường cục bộ. |
| Trình tự 31–32 | Danh mục | Thêm, sửa, ngừng dùng và kích hoạt lại. Đồng bộ hai tab. Mục mới dùng quy tắc nhóm gốc. |

## Thứ tự tích hợp đề xuất

1. **Tài khoản và phiên.** Dùng API cho đăng ký, đăng nhập, OTP email, đặt lại mật khẩu và thu hồi phiên. Kiểm tra quyền quản trị trên từng yêu cầu. Nghiệm thu bằng hai trình duyệt độc lập, gồm OTP sai, hết hạn, đã dùng và tài khoản bị khóa.
2. **Hồ sơ, đồng ý và quyền dữ liệu.** Áp dụng kiểm tra chủ sở hữu và xác thực gần đây. Theo dõi riêng trạng thái tiếp nhận, xử lý và hoàn tất xuất hoặc xóa.
3. **Tủ đồ và danh mục.** Ghép mã ổn định với PostgreSQL, tách lưu ảnh. Kiểm tra truy cập chéo tài khoản, chỉnh sửa đồng thời và lịch sử sau khi ngừng danh mục.
4. **Gợi ý và phản hồi.** Giữ bộ lọc điều kiện bắt buộc. Chỉ gọi phân tích ảnh khi được phép. Thử trường hợp dịch vụ lỗi, người dùng sửa kết quả nhận diện và rút quyền.

## Kiểm thử lại

Tại thư mục chứa package.json, dùng Node.js 24 và Chrome. Chạy lần lượt npm.cmd ci, npm.cmd test, npm.cmd run preview:html, npm.cmd run test:ui và npm.cmd run test:admin. Bộ test giao diện dùng HTML vừa dựng. Bộ quản trị chạy hai tab trên cả Vite và HTML.

Các tệp kiểm thử nằm trong apps/web/tests. Hai kiểm thử bổ sung ở wardrobe.mjs và auth.mjs. Kiểm tra cấu trúc và SQL dùng scripts/check-structure.mjs và scripts/test-db.mjs. Kiểm thử SQL bằng PGlite không chứng minh giao diện đã kết nối PostgreSQL.

**Kết quả V9.1** — Build thành công. Kiểm tra cấu trúc và SQL đạt. Cả 5 kiểm thử logic đạt. Năm kịch bản giao diện người dùng và bộ quản trị trên HTTP và HTML đều đạt. Xem nhật ký tại docs/qa.
