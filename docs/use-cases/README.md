# Tra cứu Use Case và vị trí mã nguồn

[Mở sơ đồ tổng quát V9](So-do-Use-Case-Tong-Quat-AI-Stylist-V9.png) · [Nguồn PlantUML V9](So-do-Use-Case-Tong-Quat-AI-Stylist-V9.puml) · [Hoạt động](../diagrams/activity/AI-Stylist-Hoat-Dong.pdf) · [Trình tự V2](../diagrams/sequence/AI-Stylist-Trinh-Tu-V2.pdf) · [Về đầu dự án](../../README.md)

## Bảy Use Case chính

Bấm tên nghiệp vụ để xem sơ đồ chi tiết. Hai cột cuối là số trang trong các bản PDF. Tên mô-đun là đề xuất tổ chức mã nguồn cho đồ án.

| Use Case chính | Mô-đun liên quan | Hoạt động | Trình tự V2 |
|---|---|---|---|
| [Đăng nhập](details/Use-Case-Chi-Tiet-Dang-Nhap-V5.png) | [identity](../../apps/backend/src/modules/identity/README.md) | 01–03 | 01–03 |
| [Quản lý hồ sơ và quyền dữ liệu](details/Use-Case-Chi-Tiet-Quan-Ly-Ho-So-Va-Quyen-Du-Lieu-V3.png) | [identity](../../apps/backend/src/modules/identity/README.md) | 04–05 | 04–08 |
| [Quản lý tủ đồ cá nhân](details/Use-Case-Chi-Tiet-Quan-Ly-Tu-Do-Ca-Nhan-V3.png) | [wardrobe](../../apps/backend/src/modules/wardrobe/README.md), [media](../../apps/backend/src/modules/media/README.md) | 06–08 | 09–17 |
| [Gợi ý phối đồ](details/Use-Case-Chi-Tiet-Goi-Y-Phoi-Do-V2.png) | [recommendation](../../apps/backend/src/modules/recommendation/README.md), [context](../../apps/backend/src/modules/context/README.md) | 09–10 | 18–23 |
| [Phản hồi và cá nhân hóa](details/Use-Case-Chi-Tiet-Phan-Hoi-Va-Ca-Nhan-Hoa-V2.png) | [feedback](../../apps/backend/src/modules/feedback/README.md) | 11–12 | 24–27 |
| [Quản lý tài khoản người dùng](details/Use-Case-Chi-Tiet-Quan-Ly-Tai-Khoan-Nguoi-Dung-V2.png) | [identity](../../apps/backend/src/modules/identity/README.md) | 13 | 28–30 |
| [Quản lý danh mục phối đồ](details/Use-Case-Chi-Tiet-Quan-Ly-Danh-Muc-Phoi-Do-V2.png) | [catalog](../../apps/backend/src/modules/catalog/README.md) | 14 | 31–32 |

## Tra theo mã UC01–UC24

Bấm số ở hai cột cuối để mở ảnh tương ứng. Tên tệp TypeScript là gợi ý để lập trình sau này bên trong `apps/backend/src/modules/<mô-đun>/application/`. Mỗi dòng chỉ ra nơi chịu trách nhiệm chính. Phần thêm ảnh trong UC07 còn dùng `media`, còn UC15 lấy bản chụp ngữ cảnh qua `context`.

| Mã | Tên Use Case | Mô-đun | Tệp đề xuất | Hoạt động | Trình tự |
|---|---|---|---|---|---|
| UC01 | Đăng nhập | [identity](../../apps/backend/src/modules/identity/README.md) | `auth/sign-in.ts` | [01](../diagrams/activity/png/01-Dang-nhap.png) | [01](../diagrams/sequence/png/01-Dang-nhap.png) |
| UC02 | Kiểm tra xác thực gần đây | [identity](../../apps/backend/src/modules/identity/README.md) | `auth/check-recent-auth.ts` | [05](../diagrams/activity/png/05-Xuat-xoa-du-lieu.png) | [06](../diagrams/sequence/png/06-Kiem-tra-xac-thuc-gan-day.png) |
| UC03 | Cập nhật hồ sơ | [identity](../../apps/backend/src/modules/identity/README.md) | `profile/update-profile.ts` | [04](../diagrams/activity/png/04-Ho-so-va-dong-y.png) | [04](../diagrams/sequence/png/04-Cap-nhat-ho-so.png) |
| UC04 | Quản lý đồng ý xử lý dữ liệu | [identity](../../apps/backend/src/modules/identity/README.md) | `consent/manage-consent.ts` | [04](../diagrams/activity/png/04-Ho-so-va-dong-y.png) | [05](../diagrams/sequence/png/05-Quan-ly-dong-y-xu-ly-du-lieu.png) |
| UC05 | Yêu cầu xuất dữ liệu | [identity](../../apps/backend/src/modules/identity/README.md) | `data-requests/request-export.ts` | [05](../diagrams/activity/png/05-Xuat-xoa-du-lieu.png) | [07](../diagrams/sequence/png/07-Yeu-cau-xuat-du-lieu.png) |
| UC06 | Yêu cầu xóa dữ liệu cá nhân | [identity](../../apps/backend/src/modules/identity/README.md) | `data-requests/request-deletion.ts` | [05](../diagrams/activity/png/05-Xuat-xoa-du-lieu.png) | [08](../diagrams/sequence/png/08-Yeu-cau-xoa-du-lieu-ca-nhan.png) |
| UC07 | Thêm trang phục | [wardrobe](../../apps/backend/src/modules/wardrobe/README.md) | `garments/add-garment.ts` | [06](../diagrams/activity/png/06-Them-trang-phuc.png) | [09](../diagrams/sequence/png/09-Them-trang-phuc-tu-anh.png), [10](../diagrams/sequence/png/10-Them-trang-phuc-bang-cach-nhap-thu-cong.png) |
| UC08 | Tra cứu tủ đồ | [wardrobe](../../apps/backend/src/modules/wardrobe/README.md) | `garments/search-wardrobe.ts` | [07](../diagrams/activity/png/07-Tra-cuu-va-sua.png) | [11](../diagrams/sequence/png/11-Tra-cuu-tu-do.png) |
| UC09 | Xem chi tiết trang phục | [wardrobe](../../apps/backend/src/modules/wardrobe/README.md) | `garments/get-garment.ts` | [07](../diagrams/activity/png/07-Tra-cuu-va-sua.png) | [12](../diagrams/sequence/png/12-Xem-chi-tiet-trang-phuc.png) |
| UC10 | Sửa thông tin trang phục | [wardrobe](../../apps/backend/src/modules/wardrobe/README.md) | `garments/update-garment.ts` | [07](../diagrams/activity/png/07-Tra-cuu-va-sua.png) | [13](../diagrams/sequence/png/13-Sua-thong-tin-trang-phuc.png) |
| UC11 | Đổi trạng thái khả dụng | [wardrobe](../../apps/backend/src/modules/wardrobe/README.md) | `availability/set-availability.ts` | [08](../diagrams/activity/png/08-Trang-thai-trang-phuc.png) | [14](../diagrams/sequence/png/14-Doi-trang-thai-kha-dung.png) |
| UC12 | Đưa trang phục vào lưu trữ | [wardrobe](../../apps/backend/src/modules/wardrobe/README.md) | `lifecycle/archive-garment.ts` | [08](../diagrams/activity/png/08-Trang-thai-trang-phuc.png) | [15](../diagrams/sequence/png/15-Dua-trang-phuc-vao-luu-tru.png) |
| UC13 | Khôi phục trang phục | [wardrobe](../../apps/backend/src/modules/wardrobe/README.md) | `lifecycle/restore-garment.ts` | [08](../diagrams/activity/png/08-Trang-thai-trang-phuc.png) | [16](../diagrams/sequence/png/16-Khoi-phuc-trang-phuc.png) |
| UC14 | Xóa trang phục | [wardrobe](../../apps/backend/src/modules/wardrobe/README.md) | `lifecycle/delete-garment.ts` | [08](../diagrams/activity/png/08-Trang-thai-trang-phuc.png) | [17](../diagrams/sequence/png/17-Xoa-trang-phuc.png) |
| UC15 | Yêu cầu gợi ý phối đồ | [recommendation](../../apps/backend/src/modules/recommendation/README.md) | `generate/request-recommendation.ts` | [09](../diagrams/activity/png/09-Goi-y-phoi-do.png) | [18](../diagrams/sequence/png/18-Yeu-cau-goi-y-phoi-do.png) |
| UC16 | Xem chi tiết bộ phối được gợi ý | [recommendation](../../apps/backend/src/modules/recommendation/README.md) | `details/get-outfit.ts` | [09](../diagrams/activity/png/09-Goi-y-phoi-do.png) | [19](../diagrams/sequence/png/19-Xem-chi-tiet-bo-phoi-duoc-goi-y.png) |
| UC17 | Đổi một món trong bộ phối | [recommendation](../../apps/backend/src/modules/recommendation/README.md) | `refine/swap-item.ts` | [10](../diagrams/activity/png/10-Tinh-chinh-va-chon.png) | [20](../diagrams/sequence/png/20-Doi-mot-mon-trong-bo-phoi.png) |
| UC18 | Yêu cầu tạo lại theo chỉ dẫn | [recommendation](../../apps/backend/src/modules/recommendation/README.md) | `refine/regenerate-outfit.ts` | [10](../diagrams/activity/png/10-Tinh-chinh-va-chon.png) | [21](../diagrams/sequence/png/21-Yeu-cau-tao-lai-theo-chi-dan.png) |
| UC19 | Chọn bộ phối | [feedback](../../apps/backend/src/modules/feedback/README.md) | `decisions/select-outfit.ts` | [10](../diagrams/activity/png/10-Tinh-chinh-va-chon.png) | [22](../diagrams/sequence/png/22-Chon-bo-phoi.png) |
| UC20 | Bỏ qua gợi ý | [feedback](../../apps/backend/src/modules/feedback/README.md) | `decisions/skip-recommendation.ts` | [09](../diagrams/activity/png/09-Goi-y-phoi-do.png), [10](../diagrams/activity/png/10-Tinh-chinh-va-chon.png) | [23](../diagrams/sequence/png/23-Bo-qua-goi-y.png) |
| UC21 | Xác nhận đã mặc | [feedback](../../apps/backend/src/modules/feedback/README.md) | `wear/confirm-wear.ts` | [11](../diagrams/activity/png/11-Da-mac-va-phan-hoi.png) | [24](../diagrams/sequence/png/24-Xac-nhan-da-mac.png) |
| UC22 | Gửi phản hồi về bộ phối | [feedback](../../apps/backend/src/modules/feedback/README.md) | `feedback/give-feedback.ts` | [11](../diagrams/activity/png/11-Da-mac-va-phan-hoi.png) | [25](../diagrams/sequence/png/25-Gui-phan-hoi-ve-bo-phoi.png) |
| UC23 | Quản lý lựa chọn bị chặn | [feedback](../../apps/backend/src/modules/feedback/README.md) | `blocks/manage-blocks.ts` | [12](../diagrams/activity/png/12-Ca-nhan-hoa.png) | [26](../diagrams/sequence/png/26-Quan-ly-lua-chon-bi-chan.png) |
| UC24 | Đặt lại cá nhân hóa | [feedback](../../apps/backend/src/modules/feedback/README.md) | `preferences/reset-personalization.ts` | [12](../diagrams/activity/png/12-Ca-nhan-hoa.png) | [27](../diagrams/sequence/png/27-Dat-lai-ca-nhan-hoa.png) |

**UC02** được gọi khi xuất hoặc xóa dữ liệu. **UC07** có hai trình tự ứng với thêm bằng ảnh và nhập tay. **UC17** đổi đúng một món, còn **UC18** có thể xét lại nhiều vị trí theo chỉ dẫn.

## Chức năng bổ sung chưa cấp mã

| Chức năng | Mô-đun | Hoạt động | Trình tự |
|---|---|---|---|
| Đăng ký | [identity](../../apps/backend/src/modules/identity/README.md) | [02](../diagrams/activity/png/02-Dang-ky.png) | [02](../diagrams/sequence/png/02-Dang-ky-tai-khoan.png) |
| Quên mật khẩu | [identity](../../apps/backend/src/modules/identity/README.md) | [03](../diagrams/activity/png/03-Quen-mat-khau.png) | [03](../diagrams/sequence/png/03-Quen-mat-khau.png) |
| Tra cứu tài khoản người dùng | [identity](../../apps/backend/src/modules/identity/README.md) | [13](../diagrams/activity/png/13-Tai-khoan-nguoi-dung.png) | [28](../diagrams/sequence/png/28-Tra-cuu-tai-khoan-nguoi-dung.png) |
| Xem trạng thái tài khoản | [identity](../../apps/backend/src/modules/identity/README.md) | [13](../diagrams/activity/png/13-Tai-khoan-nguoi-dung.png) | [29](../diagrams/sequence/png/29-Xem-trang-thai-tai-khoan.png) |
| Khóa hoặc mở khóa tài khoản | [identity](../../apps/backend/src/modules/identity/README.md) | [13](../diagrams/activity/png/13-Tai-khoan-nguoi-dung.png) | [30](../diagrams/sequence/png/30-Khoa-hoac-mo-khoa-tai-khoan.png) |
| Quản lý loại trang phục | [catalog](../../apps/backend/src/modules/catalog/README.md) | [14](../diagrams/activity/png/14-Danh-muc-phoi-do.png) | [31](../diagrams/sequence/png/31-Quan-ly-loai-trang-phuc.png) |
| Quản lý hoàn cảnh phối đồ | [catalog](../../apps/backend/src/modules/catalog/README.md) | [14](../diagrams/activity/png/14-Danh-muc-phoi-do.png) | [32](../diagrams/sequence/png/32-Quan-ly-hoan-canh-phoi-do.png) |

Đăng nhập dùng chung cho Người dùng và Quản trị viên. Đăng ký và Quên mật khẩu mở rộng Đăng nhập cho Người dùng. Hai nhóm quản lý tài khoản và quản lý danh mục thuộc Quản trị viên. Số trang của sơ đồ không được dùng làm mã Use Case.
