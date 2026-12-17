# AI Stylist · Bản đồ thư mục V3

Mở thư mục `ai-stylist-v3` trong VS Code. Mã nguồn dự kiến được chia theo chức năng. Bạn có thể bỏ qua các thư mục chỉ chứa `.gitkeep`. Tệp này giúp giữ thư mục trống khi đưa vào Git và được ẩn trong VS Code.

## 1. Chọn phần cần làm

| Đường dẫn | Nội dung | Khi sử dụng |
|---|---|---|
| apps/backend/src/modules | Bảy mô-đun nghiệp vụ | Chọn một mô-đun để bắt đầu |
| apps/backend/src/infrastructure | Kết nối PostgreSQL, xác thực, lưu ảnh, Gemini và dữ liệu giả | Khi tích hợp |
| apps/backend/src/workers | Xử lý ảnh và yêu cầu dữ liệu chạy nền | Tùy chọn |
| apps/admin | Web Quản trị viên | Khi làm quản trị |
| apps/web | Web Người dùng | Đã có Tủ đồ và Gợi ý hôm nay |
| database | Lược đồ, dữ liệu mẫu, kiểm thử SQL | Có sẵn lược đồ và kiểm thử |
| docs/ui-ux | Tài liệu và nguyên mẫu | Chọn theo nhu cầu |
| docs/use-cases, docs/diagrams, docs/database | Use Case, UML và CSDL V3 | Tra cứu khi phát triển |
| docs/report, docs/references | Báo cáo và các bản sao nguồn | Tra cứu |
| packages/contracts | Đặc tả OpenAPI và dữ liệu ví dụ | Khi thống nhất API |
| tests/e2e | Kiểm thử xuyên suốt từ giao diện đến dữ liệu | Tùy chọn |
| infrastructure/docker, .github/workflows | Triển khai và tự động hóa | Tùy chọn |
| scripts, .vscode | Lệnh kiểm tra và cấu hình VS Code | Có thể dùng ngay |

Mobile đã hoãn. Google Gemini API Free Tier là lựa chọn cho bản demo. Các thư mục là đề xuất tổ chức mã, đã có giao diện demo cho Tủ đồ.

## 2. Các mô-đun trong apps/backend/src/modules

| Mô-đun | Phạm vi | Thư mục con trong application |
|---|---|---|
| [identity](../../apps/backend/src/modules/identity/README.md) | Định danh, hồ sơ và quyền dữ liệu | auth, profile, consent, data-requests, accounts |
| [media](../../apps/backend/src/modules/media/README.md) | Ảnh trang phục | uploads, recognition |
| [wardrobe](../../apps/backend/src/modules/wardrobe/README.md) | Tủ đồ cá nhân | garments, availability, lifecycle |
| [context](../../apps/backend/src/modules/context/README.md) | Ngữ cảnh phối đồ | snapshots |
| [recommendation](../../apps/backend/src/modules/recommendation/README.md) | Gợi ý phối đồ | generate, details, refine |
| [feedback](../../apps/backend/src/modules/feedback/README.md) | Phản hồi và cá nhân hóa | decisions, wear, feedback, blocks, preferences |
| [catalog](../../apps/backend/src/modules/catalog/README.md) | Danh mục phối đồ | garment-types, occasions |

### Bên trong một mô-đun

| Thư mục | Trách nhiệm |
|---|---|
| presentation/routes | Nhận yêu cầu qua API |
| presentation/schemas | Kiểm tra dữ liệu đầu vào |
| application | Xử lý Use Case theo từng nhóm ở bảng trên |
| domain/entities | Đối tượng nghiệp vụ |
| domain/rules | Điều kiện và ràng buộc nghiệp vụ |
| ports | Giao diện kết nối dữ liệu hoặc dịch vụ bên ngoài |
| infrastructure/repositories | Truy vấn và ghi dữ liệu riêng của mô-đun |
| tests | Kiểm thử cạnh mã nguồn nếu cần |

Riêng recommendation có thêm domain/filters và domain/ranking để tách lọc ràng buộc khỏi xếp hạng. Thư mục media/infrastructure/image-processing dành cho xử lý ảnh.

**Ví dụ UC07** · Có thể bắt đầu bằng nhập tay tại `apps/backend/src/modules/wardrobe/application/garments/add-garment.ts`. Sau đó thêm nhánh nhận diện ảnh ở `media/application/recognition/`. Khi Gemini hết hạn mức, người dùng vẫn có thể nhập tay.

## 3. Cấu trúc giao diện

Hai khu vực web có cùng quy ước. Dưới `src/features/`, admin có auth, users và catalog. Web Người dùng có auth, profile, wardrobe, recommendation và feedback.

| Vị trí thuộc mỗi chức năng | Ý nghĩa |
|---|---|
| pages | Màn hình |
| components | Thành phần chỉ dùng ở chức năng này |
| services | Hàm gọi API |
| hooks | Logic tương tác khi cần tách riêng |
| types | Kiểu dữ liệu riêng khi cần |

Thành phần dùng lại nằm trong `src/shared/`. Tệp ảnh, biểu tượng và phông chữ nằm trong `src/assets/`. Định tuyến đặt ở `src/app/routes/`. Tài liệu thiết kế lưu ở [docs/ui-ux](../ui-ux/README.md).

## 4. Tra cứu và kiểm tra

Mở [bảng UC01–UC24](../use-cases/README.md) để tìm đúng màn hình, sơ đồ và tên tệp dự kiến. Với Node.js 24, chạy `npm run check` tại thư mục gốc. Để kiểm thử SQL, chạy `npm ci` rồi `npm test`. Kiểm thử dùng PGlite trong bộ nhớ. Windows có thể dùng `npm.cmd` nếu PowerShell chặn npm.ps1.

Bộ kiểm tra giữ yêu cầu về bảy thư mục mô-đun chính và hồ sơ thiết kế. Các thư mục con dự phòng có thể để trống hoặc bỏ đi. Khi chia sẻ ZIP, lưu ý docs/references có bản sao tài liệu kèm liên kết thư viện cá nhân.
