# Thư viện trang phục mẫu

Ảnh được nhập từ thư mục gồm `ao/ao-001.png`, `quan-vay/quan-vay-001.png`,
`vay-lien/vay-lien-001.png`, `ao-khoac/ao-khoac-001.png`, `giay/giay-001.png`
và `tui/tui-001.png`. Mỗi nhóm dùng số 001–100. Hỗ trợ PNG, JPEG và WebP.

Từ `apps/backend`, chạy `npm.cmd run import:library -- "C:\\duong-dan\\AI-Stylist-Images" --gender female`
cho đồ nữ, hoặc dùng `--gender male` cho đồ nam. Nên để ảnh nam và nữ trong hai
thư mục nguồn riêng. Mã lưu có tiền tố `female-` hoặc `male-`, nên hai nhóm có thể
dùng cùng tên ảnh.
Lệnh nhập chỉ thêm mã mới, từ chối trùng mã và không sửa ảnh đã nhập. Ảnh được chuyển
sang WebP, cạnh dài tối đa 1200 px. Đặt `metadata.json` tùy chọn tại thư mục nguồn,
với khóa như `ao-001` và các trường `name`, `color`, `style`. Nếu thiếu, màu được ghi
“Chưa xác định” và phong cách để trống. Có thể đặt trường `gender` của từng mẫu
thành `male` hoặc `female` để ghi đè lựa chọn của lệnh. Mẫu cũ chưa có phân loại
được hiển thị là “Chưa phân loại”.

Backend chỉ hiển thị mẫu có nhóm tương ứng đang hoạt động trong danh mục PostgreSQL.
Quản trị viên thiết lập danh mục trước khi sử dụng. Khi chọn mẫu, ứng dụng lưu bản
trang phục và ảnh riêng của người dùng. Thư viện chung được quản lý bằng manifest
và thư mục `assets`, không chứa dữ liệu cá nhân.

Danh mục hiện có 96 mẫu từ thư viện ban đầu và 15 mẫu nam số 41–55 từ bộ kiểm thử. Với bộ 15 mẫu, ảnh nền trắng dùng để xem trong thư viện, còn ảnh WebP trong suốt tương ứng được lưu riêng cho camera. Mười nền kiểm thử của mỗi mẫu không tạo thêm bản sao trong danh mục.

Thư viện hiện có 76 ảnh tách nền cho áo, áo khoác, quần và váy. Khi thêm vào tủ, ảnh gốc và ảnh trong suốt được lưu riêng. Giày và túi giữ ảnh gốc. Có thể chuẩn bị ảnh cho mẫu mới bằng tools/matting/prepare_library_cutouts.py với mô hình ONNX và SAM cài sẵn trên máy. Hãy kiểm tra ảnh kết quả trước khi thêm vào manifest.
