# Quy ước làm việc AI Stylist

- Giữ nguyên các quyết định nghiệp vụ và giao diện đã được người dùng chốt.
- Sau mỗi thay đổi dự án, chạy kiểm thử phù hợp và tạo Git commit với thông điệp rõ ràng.
- Kiểm tra git diff và git status trước khi commit. Không đưa .env, khóa API, mật khẩu hoặc dữ liệu cá nhân vào Git.
- Người dùng đã ủy quyền push sau mỗi commit của dự án lên `origin` của AI-Stylist. Kiểm tra nhánh và remote trước khi push, không force push.
- Không ghi đè thay đổi của người dùng. Nếu remote có thay đổi xung đột, báo người dùng để xử lý.
