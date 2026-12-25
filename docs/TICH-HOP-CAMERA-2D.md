# Camera 2D và tách nền

## Chạy thử

Trên Windows, mở `CHAY-DEMO.cmd` ở thư mục gốc. Tệp tự cài thư viện Node khi cần và khởi động giao diện. Nếu dịch vụ tách nền đã được cài trong `tools/matting`, tệp cũng khởi động dịch vụ đó. Giữ cửa sổ chạy mở trong lúc sử dụng.

Tại thư mục gốc, dùng Node.js 24 trở lên.

```powershell
npm.cmd ci
npm.cmd run dev
```

Mở địa chỉ Vite hiển thị, vào **Phòng thử đồ**, chọn một áo và tùy chọn một quần trong hai ngăn lấy từ tủ đồ, rồi bật camera. Trình duyệt cần cấp quyền camera và chạy qua localhost hoặc HTTPS. Camera chỉ bật khi nhấn nút và dừng khi rời trang. MediaPipe cùng model và WASM được phục vụ từ dự án.

Ảnh dùng cho thử đồ cần là ảnh chính diện với nền trong suốt. Món còn nền được đánh dấu **Cần tách nền**. Nhấn **Tách nền** ngay trên thẻ món đó khi dịch vụ v1.0 đang chạy. Sau khi lưu, món được tự chọn để thử trên camera. Món đã có nền trong suốt có thể chọn ngay. Một số ảnh có hình dạng không phù hợp với Camera 2D sẽ hiện thông báo khi chọn. Có thể thay ảnh trong phần Sửa của tủ đồ. Có thể thử riêng một áo hoặc phối một áo với một quần. Quần được vẽ dưới gấu áo. Chưa triển khai che khuất bàn tay, mặt và nhiều lớp áo của luồng 6.

## Tách nền v1.0 trên máy

Chạy một lần trên Windows có Python 3.12 và Python Launcher.

```powershell
Set-Location tools/matting
powershell -ExecutionPolicy Bypass -File .\install.ps1
.\.venv\Scripts\python.exe server.py
```

Giữ cửa sổ dịch vụ mở. Trong tủ đồ chọn tách nền v1.0 và loại trang phục cần giữ. Kết quả được xem trước và chỉ lưu khi chọn dùng ảnh đã xử lý. Dịch vụ chỉ lắng nghe trên 127.0.0.1:8765, xử lý lần lượt trên CPU và không lưu ảnh yêu cầu xuống đĩa. Lần cài đầu tải thư viện và trọng số khoảng 1,2 GB. Mô hình được nạp khi xử lý ảnh đầu tiên.

Có thể dùng mô hình đã cài qua biến `STYLIST_MATTING_MODELS`, hoặc đặt riêng `STYLIST_MATTING_PARSER` và `STYLIST_MATTING_SAM` thành đường dẫn thư mục parser và tệp checkpoint. Nếu chạy giao diện từ một origin khác localhost, cấu hình danh sách origin chính xác, phân cách bằng dấu phẩy, qua `STYLIST_MATTING_ORIGINS` trước khi khởi động dịch vụ. Trình duyệt có thể yêu cầu quyền truy cập mạng cục bộ.

Chế độ tự động dùng dịch vụ trên máy khi có sẵn và chuyển sang MODNet trong trình duyệt khi không kết nối được. MODNet tải theo nhu cầu ở lần đầu và dùng chung phiên xử lý cho các ảnh tiếp theo. Có thể chọn trực tiếp MODNet trong phần tùy chỉnh. Kiểm tra giấy phép các mô hình trước khi phân phối hoặc triển khai sản phẩm. Bộ phát hiện tùy chọn của CLI có metadata AGPL-3.0. Giấy phép SAM nằm trong tools/matting/vendor.

## Kiểm thử

```powershell
npm.cmd run build
npm.cmd test
node apps/web/tests/tryon.mjs
python -m unittest discover -s tools/matting -p test_server.py
```

Bài kiểm thử Chrome dùng camera giả lập và tự khởi động Vite trên cổng 5198. Để đánh giá độ bám theo người thực, cần bật camera thật và kiểm tra các tư thế. Tách nền không tái tạo chính xác phần trang phục bị che khuất. Kiểm tra viền và chi tiết ảnh trước khi lưu.

Không có thay đổi schema hoặc migration cơ sở dữ liệu. Ảnh thay thế dùng cơ chế lưu ảnh hiện có và kiểm tra quyền sở hữu món đồ.
