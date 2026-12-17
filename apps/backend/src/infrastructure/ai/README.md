# Tích hợp AI dự kiến

Bản thử dùng quy tắc phối đồ. Gemini chỉ là phương án tham khảo. Chưa chọn cố định model và chưa gọi API. Thư mục `gemini/` dành cho kết nối nhà cung cấp. Thư mục `mock/` dành cho dữ liệu giả khi kiểm thử hoặc trình diễn ngoại tuyến.

Khóa chỉ đọc từ môi trường máy chủ. Khi dùng gói miễn phí, ưu tiên ảnh mẫu không có thông tin cá nhân. Nếu nhận diện lỗi hoặc hết hạn mức, cho phép nhập tay. Mô-đun recommendation quyết định các món hợp lệ và thứ tự bộ phối.
