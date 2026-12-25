# AI Stylist · Bản tích hợp thử nghiệm 16/12/2026

# Tích hợp Camera 2D

Xem [hướng dẫn Camera 2D và tách nền](docs/TICH-HOP-CAMERA-2D.md) để chạy phòng thử đồ và dịch vụ tách nền v1.0.

Đọc [kết quả 10 điểm, cách cài đặt và giới hạn](AI-Stylist-Ra-soat-10-diem.md) trước khi chạy. Chế độ API dùng bản build riêng. Hướng dẫn V9.1 dưới đây dành cho demo.

# AI Stylist V9.1

[Xem báo cáo rà soát và thay đổi](AI-Stylist-Ra-soat-V9.1.md)

# AI Stylist · V9 · Danh mục phối đồ

Giải nén rồi chạy `npm.cmd ci` và `npm.cmd run dev` tại thư mục chứa package.json hoặc mở AI-Stylist-Demo.html.

## Trang 07 · Danh mục phối đồ

Đăng nhập bằng admin@stylist.test và Stylist@123 rồi chọn Danh mục phối đồ. Dùng tài khoản thử, dữ liệu và quyền chỉ được mô phỏng trong trình duyệt.

- Tìm kiếm không dấu, lọc trạng thái, thêm, sửa, ngừng dùng, kích hoạt lại. Mục mới cần chọn nhóm quy tắc gốc để dùng khi xếp hạng và phối đồ.
- Tên có thể thay đổi mà mã liên kết vẫn giữ nguyên. Loại ngừng dùng vẫn có thể tra cứu với món đã lưu. Mục đó không được chọn cho món mới hoặc gợi ý mới.
- Khi thay đổi danh mục, các tab cùng địa chỉ cập nhật và tính lại gợi ý. Lịch sử đã lưu vẫn còn. Dữ liệu của bản HTML khác đường dẫn hoặc địa chỉ Vite khác cổng có thể tách biệt.
- AdminApp.tsx quản lý điều hướng. apps/admin/src/features/catalog chứa giao diện. apps/web/src/shared/catalog.ts cung cấp dữ liệu dùng chung. Sau khi build bằng npm run preview:html, chạy npm run test:admin để thử hai vai trò trên Vite và HTML.

## Trang 06 · Quản trị viên

Đăng nhập bằng **admin@stylist.test** và mật khẩu **Stylist@123**. Đây là tài khoản minh họa công khai. Chỉ dùng dữ liệu giả. Quyền và trạng thái hiện được kiểm tra ở frontend, chưa có máy chủ xác thực hoặc nhật ký độc lập.

- Tìm tên không dấu, email hoặc mã. Chọn thẻ trạng thái để lọc. Chọn hàng để xem lịch sử, khóa hoặc mở khóa và xác nhận.
- Năm hàng có nhãn Mẫu chỉ phục vụ thử giao diện. Muốn thử đăng nhập sau khi khóa, hãy đăng ký tài khoản thử. Mở hai tab cùng địa chỉ trong cùng trình duyệt, một tab người dùng và một tab quản trị. Tài khoản trên cổng khác hoặc file HTML khác có thể không xuất hiện.
- Trạng thái được lưu riêng với mật khẩu. Khóa tài khoản sẽ kết thúc phiên người dùng ở tab khác và chặn đăng nhập. Mở khóa cho phép đăng nhập lại.
- Giao diện và nghiệp vụ quản trị nằm ở apps/admin/src/features/users. Ứng dụng web dùng chung màn hình đăng nhập và nạp trang theo phiên. Chạy `npm run preview:html` trước `npm run test:admin` khi kiểm thử bằng Chrome.


## Trang 05 · Đăng nhập, đăng ký và quên mật khẩu

Dùng Node.js 24 trở lên. Chạy `npm ci` rồi `npm run dev` tại thư mục chứa package.json. Truy cập địa chỉ localhost do Vite in ra. Chọn **Khám phá tủ đồ mẫu** để dùng dữ liệu demo của V6 trên cùng địa chỉ.

- Chọn Đăng ký, dùng email và mật khẩu thử nghiệm. Chọn Quên mật khẩu, nhập email đã đăng ký, gửi mã và nhập OTP thử nghiệm hiển thị trên màn hình. Xác nhận rồi nhập hai lần mật khẩu mới. Chưa gửi email thật. Mã có hiệu lực 5 phút trong trang đang mở, tối đa 5 lần nhập sai, gửi lại sau 60 giây. Chỉ dùng tài khoản thử.
- Phiên dùng sessionStorage của tab. Tủ đồ, hồ sơ và phản hồi lưu theo mã tài khoản trong localStorage. Các tài khoản mới có cùng tám món mẫu ban đầu và lưu thay đổi độc lập.
- Mã trong apps/web/src/features/auth gồm trang, trường mật khẩu và dịch vụ demoAuth. shared/session.ts quản lý phiên và khóa lưu trữ. Tài khoản chỉ phục vụ thử giao diện, chưa có API xác thực, email, phân quyền quản trị hoặc thu hồi phiên trên máy chủ. Không dùng thông tin thật.
- Chạy `npm test`, `npm run preview:html` rồi `npm run test:ui` với Chrome. Bản HTML độc lập được tạo ở thư mục gốc.

## Trang 04 · Hồ sơ

Trong thư mục chứa package.json, dùng Node.js 24 trở lên, chạy `npm ci` rồi `npm run dev`. Mở địa chỉ Vite in ra. Để tạo lại bản HTML độc lập, chạy `npm run preview:html` trước khi chạy `npm run test:ui` trên máy có Chrome.

- UC03 lưu tên và phong cách bằng nút Lưu hồ sơ. Múi giờ demo cố định theo Việt Nam.
- UC04 lưu riêng từng lần cấp hoặc rút quyền. Hai quyền mặc định tắt. Bật cá nhân hóa để dùng phong cách và tín hiệu từ lịch sử khi xếp hạng. Tắt quyền sẽ ngừng dùng các tín hiệu đó, vẫn giữ lịch sử và danh sách chặn. Quyền phân tích ảnh chỉ ghi nhận lựa chọn, chưa kết nối Gemini.
- UC02 mô phỏng xác thực trong 10 phút, hết hiệu lực khi tải lại. UC05 và UC06 chỉ lưu yêu cầu trên trình duyệt, mỗi loại một yêu cầu chờ. Chưa xử lý trên máy chủ. Khôi phục demo đặt lại cả hồ sơ và quyền dữ liệu.
- Mã trong apps/web/src/features/profile gồm services cho kiểu dữ liệu và quy tắc, hooks cho trạng thái, components cho yêu cầu dữ liệu và pages cho giao diện. Kiểm thử trong apps/web/tests/profile.mjs.

## Trang 01 · Tủ đồ

Mở **AI-Stylist-Demo.html** bằng Chrome hoặc Edge để thử ngay. Chọn thẻ trang phục để xem chi tiết, sau đó nhấn Sửa. Tìm thử “so mi”, đổi trạng thái, lưu trữ hoặc chọn Khôi phục demo để trở lại tám món ban đầu.

## Trang 02 · Gợi ý hôm nay

Chọn Gợi ý hôm nay trong thanh bên. Chọn hoàn cảnh để xem ngay 1–3 bộ. Thay đổi Yêu cầu thêm rồi nhấn Gợi ý lại. Trong Xem chi tiết, Đổi chỉ thay thế một món cùng nhóm. Kết quả trước cho phép quay lại trong tối đa 10 lần hiển thị. Khi rời trang, các phiên bản tinh chỉnh tạm thời được đặt lại. Lựa chọn và lượt bỏ qua được ghi trong Phản hồi. Chọn bộ chưa ghi nhận đã mặc.

Mã điều hướng chung nằm ở apps/web/src/App.tsx. Trong features/recommendation, services/outfits.ts lọc và phối đồ, components hiển thị thẻ và chi tiết, pages điều phối trạng thái. Chạy npm run test:outfits để kiểm thử nghiệp vụ, npm run test:ui để thử cả năm nhóm trang trên Chrome.

Bản demo dùng các mẫu áo + quần/váy hoặc váy liền, thêm phụ kiện tùy yêu cầu, xếp hạng theo nhãn phong cách và hoàn cảnh. Mỗi nhóm xét tối đa 12 món phù hợp đầu tiên. Yêu cầu thêm là lựa chọn có cấu trúc. Bản thử chưa dùng Gemini hoặc lưu lịch sử phối đồ trên máy chủ. Xóa mềm ẩn món theo thời điểm xóa, không giải phóng dung lượng ảnh. Giữ cùng địa chỉ trình duyệt để tiếp tục dùng dữ liệu V3. HTML mở từ đường dẫn khác có thể có kho dữ liệu riêng.

## Trang 03 · Phản hồi và cá nhân hóa

Mở Gợi ý hôm nay → Xem chi tiết → Chọn bộ này hoặc Bỏ qua bộ này → Xem lịch sử. Bộ đã chọn chỉ chuyển sang Đã mặc khi bạn xác nhận. Thích hoặc Không thích có thể thay đổi sau đó. Chặn một món hoặc cả nhóm để loại khỏi lần gợi ý tiếp theo. Đặt lại cá nhân hóa giữ lịch sử và các lựa chọn chặn. Khôi phục demo sẽ đưa toàn bộ dữ liệu về ban đầu.

Mã mới nằm ở apps/web/src/features/feedback. services/feedback.ts dựng lại hồ sơ từ các sự kiện, hooks/useFeedback.ts quản lý lưu cục bộ, components và pages xử lý giao diện. Với bản demo, mỗi lượt thích/không thích được tính +2/-2, xác nhận mặc +1 khi chưa đánh giá. Mức ưu tiên theo từng món và hoàn cảnh được giới hạn trong khoảng −1 đến 1. Chọn và bỏ qua chỉ lưu lịch sử. Đây là quy tắc thử nghiệm, chưa có mô hình học theo lô hoặc đồng bộ máy chủ. Ảnh tự tải lên được tham chiếu từ tủ hiện tại để tiết kiệm dung lượng.

## Phát triển bằng VS Code

Mở thư mục ai-stylist-v7, dùng Node.js 24 và chạy từ thư mục gốc.

```sh
npm ci
npm run dev
```

Mở URL do Vite in trong terminal. Có thể dùng npm.cmd trên Windows. Các lệnh dùng chung package.json ở gốc.

| Lệnh | Mục đích |
|---|---|
| npm run preview:html | Kiểm tra TypeScript, build Vite và cập nhật HTML độc lập |
| npm run test:ui | Thử bản HTML bằng Chrome cài trên máy, cập nhật ảnh PNG |
| npm run format | Định dạng mã web với Prettier |
| npm test | Kiểm tra khung dự án và SQL V3 bằng PGlite |

## Vị trí mã trong apps/web/src/features/wardrobe

- pages/WardrobePage.tsx điều phối bộ lọc, chế độ xem và hộp thoại.
- components chứa thẻ ảnh, thống kê, hộp thoại và biểu mẫu.
- types/garment.ts khai báo kiểu dữ liệu, danh mục và quy tắc tìm kiếm.
- services/wardrobe.ts quản lý dữ liệu demo và localStorage. Khi tích hợp API, thay tầng này và bổ sung kiểm tra quyền trên máy chủ.
- shared/styles/theme.css nằm ở cấp src, chứa kiểu dùng chung.

## Phạm vi bản thử

Tham khảo [demo Founder OS](https://ai-stylist-founder-os.vercel.app/san-pham). Giữ bốn số liệu tổng quan và bộ lọc. Ảnh mẫu được tạo cho bản thử. Yêu thích là đề xuất UI, độc lập với phản hồi về bộ phối. Dữ liệu chỉ lưu trên trình duyệt hiện tại, riêng cho từng địa chỉ. Nếu bộ nhớ đầy, thay đổi chỉ tồn tại trong phiên. Ảnh JPG, PNG hoặc WebP tải lên tối đa 100 MB và 100 triệu pixel. Ảnh được thu nhỏ để tách nền, mỗi ảnh lưu tối đa 5 MB. Chưa có xác thực máy chủ, PostgreSQL trực tuyến hoặc nhận diện Gemini. Các trạng thái chi tiết là dữ liệu minh họa theo demo. Cần thống nhất ánh xạ với trường available trước khi nối cơ sở dữ liệu.

[Use Case và biểu đồ](docs/use-cases/README.md) · [Cấu trúc](docs/architecture/CAU-TRUC-THU-MUC-AI-STYLIST.md) · [Thiết kế CSDL](database/README.md)

Thư mục docs/references chứa bản sao tài liệu cá nhân. Kiểm tra trước khi chia sẻ dự án.
