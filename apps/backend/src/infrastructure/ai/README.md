# Nhận diện ảnh trang phục bằng Gemini

1. Tạo API key trong [Google AI Studio](https://aistudio.google.com/) và chọn một model hỗ trợ ảnh đầu vào, structured output và hạn mức phù hợp trong dự án đó.
2. Trong `apps/backend/.env` đặt `GEMINI_API_KEY` và `GEMINI_MODEL` (ví dụ `gemini-3.1-flash-lite` nếu model này có sẵn cho dự án). Không đưa khóa vào frontend hay Git. Khởi động lại máy chủ. Không tự động bật thanh toán.
3. Trong Hồ sơ bật quyền Phân tích ảnh bằng AI. Tại Tủ đồ > Thêm món đồ, chọn ảnh mẫu không có người/thông tin cá nhân/dữ liệu bí mật, xác nhận và bấm Phân tích ảnh bằng AI.
4. Kiểm tra hoặc sửa tên, màu, nhóm và phong cách từ kết quả, sau đó bấm Lưu món đồ. API nhận diện không ghi món đồ, không lưu ảnh trên máy chủ và không gửi ID tài khoản tới Gemini; gói miễn phí có thể dùng dữ liệu để cải thiện dịch vụ của Google. `store: false` không thay thế điều khoản xử lý dữ liệu của Google.

Backend chỉ dùng danh mục đang hoạt động từ CSDL và kiểm tra lại quyền khi nhận kết quả. Nếu thiếu cấu hình, ảnh không nhận diện được hoặc hết hạn mức, vẫn nhập và lưu thủ công bình thường. Mô-đun recommendation vẫn quyết định phối đồ bằng quy tắc. Kiểm thử dùng nhà cung cấp giả, không thực hiện yêu cầu tính phí.

Tài liệu: [Interactions API](https://ai.google.dev/gemini-api/docs/interactions), [Điều khoản Gemini](https://ai.google.dev/gemini-api/terms).
