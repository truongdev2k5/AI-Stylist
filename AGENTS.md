# Quy ước làm việc AI Stylist

- Giữ nguyên các quyết định nghiệp vụ và giao diện đã được người dùng chốt.
- Khi sửa Backend hoặc thêm chức năng, đối chiếu API, mô hình dữ liệu, ràng buộc và quyền truy cập PostgreSQL. Nếu cần thay đổi CSDL, tạo migration có phiên bản, cập nhật tài liệu và kiểm thử trên CSDL thử nghiệm trước khi triển khai. Kiểm tra cả dữ liệu hiện có và khả năng tương thích; không sửa schema khi không cần.
- Kiểm thử luồng Backend–CSDL liên quan sau mỗi thay đổi. Báo rõ migration cần chạy và rủi ro dữ liệu trước khi áp dụng lên CSDL thật.
- Sau mỗi thay đổi dự án, chạy kiểm thử phù hợp và tạo Git commit với thông điệp rõ ràng.
- Kiểm tra git diff và git status trước khi commit. Không đưa .env, khóa API, mật khẩu hoặc dữ liệu cá nhân vào Git.
- Người dùng đã ủy quyền push sau mỗi commit của dự án lên `origin` của AI-Stylist. Kiểm tra nhánh và remote trước khi push, không force push.
- Không ghi đè thay đổi của người dùng. Nếu remote có thay đổi xung đột, báo người dùng để xử lý.
