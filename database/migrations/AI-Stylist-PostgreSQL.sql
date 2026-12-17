-- AI Stylist | Mô hình PostgreSQL đề xuất cho đồ án
-- Chạy một lần trên cơ sở dữ liệu trống, với vai trò sở hữu mô hình.
-- Lần chạy thứ hai dừng nếu schema đã tồn tại. Không xóa bảng có sẵn.
BEGIN;
CREATE SCHEMA ai_stylist;
REVOKE ALL ON SCHEMA ai_stylist FROM PUBLIC;
SET LOCAL search_path TO ai_stylist, pg_catalog;
SET LOCAL TIME ZONE 'UTC';


-- 01. Tài khoản
CREATE TABLE accounts (
    account_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    auth_issuer text NOT NULL,
    auth_subject text NOT NULL,
    login_name text NOT NULL,
    role text DEFAULT 'user' NOT NULL,
    status text DEFAULT 'active' NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    UNIQUE (auth_issuer, auth_subject),
    CHECK (role IN ('user','admin') AND status IN ('active','locked')),
    CHECK (btrim(login_name) <> '' AND btrim(auth_subject) <> '' AND btrim(auth_issuer) <> '')
);
COMMENT ON TABLE accounts IS 'Tài khoản';
COMMENT ON COLUMN accounts.account_id IS 'Mã tài khoản nội bộ.';
COMMENT ON COLUMN accounts.auth_issuer IS 'Nhà phát hành danh tính đã xác minh.';
COMMENT ON COLUMN accounts.auth_subject IS 'Định danh do nhà phát hành cấp.';
COMMENT ON COLUMN accounts.login_name IS 'Tên đăng nhập để tra cứu.';
COMMENT ON COLUMN accounts.role IS 'Vai trò user hoặc admin.';
COMMENT ON COLUMN accounts.status IS 'Trạng thái active hoặc locked.';
COMMENT ON COLUMN accounts.created_at IS 'Thời điểm tạo tài khoản.';

-- 02. Phiên đăng nhập
CREATE TABLE auth_sessions (
    session_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    account_id uuid NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    last_auth_at timestamptz DEFAULT now() NOT NULL,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    FOREIGN KEY (account_id) REFERENCES accounts(account_id),
    UNIQUE (account_id,session_id),
    CHECK (last_auth_at >= created_at AND last_auth_at < expires_at),
    CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);
COMMENT ON TABLE auth_sessions IS 'Phiên đăng nhập';
COMMENT ON COLUMN auth_sessions.session_id IS 'Mã phiên nội bộ.';
COMMENT ON COLUMN auth_sessions.account_id IS 'Tài khoản sở hữu phiên.';
COMMENT ON COLUMN auth_sessions.created_at IS 'Thời điểm tạo phiên.';
COMMENT ON COLUMN auth_sessions.last_auth_at IS 'Lần xác thực thành công gần nhất.';
COMMENT ON COLUMN auth_sessions.expires_at IS 'Thời điểm hết hạn phiên.';
COMMENT ON COLUMN auth_sessions.revoked_at IS 'Thời điểm thu hồi nếu có.';

-- 03. Hồ sơ cá nhân
CREATE TABLE user_profiles (
    account_id uuid PRIMARY KEY,
    display_name text NOT NULL,
    style_preferences jsonb DEFAULT '[]' NOT NULL,
    time_zone text DEFAULT 'Asia/Ho_Chi_Minh' NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    FOREIGN KEY (account_id) REFERENCES accounts(account_id),
    CHECK (jsonb_typeof(style_preferences)='array' AND btrim(display_name)<>'')
);
COMMENT ON TABLE user_profiles IS 'Hồ sơ cá nhân';
COMMENT ON COLUMN user_profiles.account_id IS 'Tham chiếu tài khoản chủ hồ sơ.';
COMMENT ON COLUMN user_profiles.display_name IS 'Tên hiển thị.';
COMMENT ON COLUMN user_profiles.style_preferences IS 'Danh sách phong cách người dùng chọn.';
COMMENT ON COLUMN user_profiles.time_zone IS 'Múi giờ dùng để xác định ngày mặc.';
COMMENT ON COLUMN user_profiles.updated_at IS 'Lần cuối lưu hồ sơ.';

-- 04. Đồng ý xử lý dữ liệu
CREATE TABLE consent_records (
    record_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_id uuid NOT NULL,
    purpose text NOT NULL,
    notice_version text NOT NULL,
    granted boolean NOT NULL,
    recorded_at timestamptz DEFAULT now() NOT NULL,
    FOREIGN KEY (account_id) REFERENCES accounts(account_id),
    CHECK (btrim(purpose)<>'' AND btrim(notice_version)<>'')
);
COMMENT ON TABLE consent_records IS 'Đồng ý xử lý dữ liệu';
COMMENT ON COLUMN consent_records.record_id IS 'Số thứ tự tự sinh để phân xử khi trùng giờ.';
COMMENT ON COLUMN consent_records.account_id IS 'Tài khoản thực hiện lựa chọn.';
COMMENT ON COLUMN consent_records.purpose IS 'Mục đích xử lý, ví dụ phân tích ảnh.';
COMMENT ON COLUMN consent_records.notice_version IS 'Phiên bản nội dung đã thông báo.';
COMMENT ON COLUMN consent_records.granted IS 'Đúng khi cấp, sai khi rút đồng ý.';
COMMENT ON COLUMN consent_records.recorded_at IS 'Thời điểm ghi nhận quyết định.';

-- 05. Yêu cầu xuất hoặc xóa dữ liệu
CREATE TABLE data_requests (
    request_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    account_id uuid NOT NULL,
    session_id uuid NOT NULL,
    request_type text NOT NULL,
    scope jsonb NOT NULL,
    request_key uuid NOT NULL,
    status text DEFAULT 'received' NOT NULL,
    requested_at timestamptz DEFAULT now() NOT NULL,
    completed_at timestamptz,
    FOREIGN KEY (account_id,session_id) REFERENCES auth_sessions(account_id,session_id),
    UNIQUE (account_id,request_key),
    CHECK (request_type IN ('export','delete') AND jsonb_typeof(scope)='object' AND scope<>'{}'::jsonb),
    CHECK (status IN ('received','processing','partial','completed','failed')),
    CHECK ((status='completed')=(completed_at IS NOT NULL) AND (completed_at IS NULL OR completed_at>=requested_at))
);
COMMENT ON TABLE data_requests IS 'Yêu cầu xuất hoặc xóa dữ liệu';
COMMENT ON COLUMN data_requests.request_id IS 'Mã yêu cầu.';
COMMENT ON COLUMN data_requests.account_id IS 'Chủ dữ liệu, cùng khóa ghép với phiên.';
COMMENT ON COLUMN data_requests.session_id IS 'Phiên dùng để gửi yêu cầu.';
COMMENT ON COLUMN data_requests.request_type IS 'export để xuất hoặc delete để xóa.';
COMMENT ON COLUMN data_requests.scope IS 'Đối tượng JSON mô tả phạm vi.';
COMMENT ON COLUMN data_requests.request_key IS 'Mã chống gửi lặp theo tài khoản.';
COMMENT ON COLUMN data_requests.status IS 'received, processing, partial, completed hoặc failed.';
COMMENT ON COLUMN data_requests.requested_at IS 'Thời điểm máy chủ tiếp nhận.';
COMMENT ON COLUMN data_requests.completed_at IS 'Thời điểm xử lý hoàn tất.';

-- 06. Nhật ký quản trị
CREATE TABLE admin_audit_logs (
    log_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    admin_id uuid NOT NULL,
    action text NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    occurred_at timestamptz DEFAULT now() NOT NULL,
    FOREIGN KEY (admin_id) REFERENCES accounts(account_id),
    CHECK (action IN ('create','update','deactivate','lock','unlock')),
    CHECK (entity_type IN ('accounts','garment_types','occasions'))
);
COMMENT ON TABLE admin_audit_logs IS 'Nhật ký quản trị';
COMMENT ON COLUMN admin_audit_logs.log_id IS 'Mã dòng nhật ký tự sinh.';
COMMENT ON COLUMN admin_audit_logs.admin_id IS 'Tài khoản quản trị thực hiện.';
COMMENT ON COLUMN admin_audit_logs.action IS 'create, update, deactivate, lock hoặc unlock.';
COMMENT ON COLUMN admin_audit_logs.entity_type IS 'Bảng chứa đối tượng quản lý.';
COMMENT ON COLUMN admin_audit_logs.entity_id IS 'Mã đối tượng theo bảng, tham chiếu logic.';
COMMENT ON COLUMN admin_audit_logs.occurred_at IS 'Thời điểm thực hiện thao tác.';

-- 07. Tủ đồ cá nhân
CREATE TABLE wardrobes (
    account_id uuid PRIMARY KEY,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    FOREIGN KEY (account_id) REFERENCES accounts(account_id),
    CHECK (version>0)
);
COMMENT ON TABLE wardrobes IS 'Tủ đồ cá nhân';
COMMENT ON COLUMN wardrobes.account_id IS 'Chủ tủ đồ.';
COMMENT ON COLUMN wardrobes.version IS 'Phiên bản tăng dần của tủ.';
COMMENT ON COLUMN wardrobes.created_at IS 'Thời điểm tạo tủ.';
COMMENT ON COLUMN wardrobes.updated_at IS 'Thời điểm thay đổi gần nhất.';

-- 08. Loại trang phục
CREATE TABLE garment_types (
    type_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name text NOT NULL,
    description text,
    active boolean DEFAULT true NOT NULL,
    CHECK (btrim(name)<>'')
);
COMMENT ON TABLE garment_types IS 'Loại trang phục';
COMMENT ON COLUMN garment_types.type_id IS 'Mã định danh danh mục.';
COMMENT ON COLUMN garment_types.name IS 'Tên hiển thị.';
COMMENT ON COLUMN garment_types.description IS 'Mô tả phạm vi áp dụng.';
COMMENT ON COLUMN garment_types.active IS 'Được phép chọn cho dữ liệu mới.';

-- 09. Trang phục
CREATE TABLE garments (
    garment_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    account_id uuid NOT NULL,
    type_id uuid NOT NULL,
    name text NOT NULL,
    color text NOT NULL,
    attributes jsonb DEFAULT '{}' NOT NULL,
    available boolean DEFAULT true NOT NULL,
    archived_at timestamptz,
    deleted_at timestamptz,
    version integer DEFAULT 1 NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    FOREIGN KEY (account_id) REFERENCES wardrobes(account_id),
    FOREIGN KEY (type_id) REFERENCES garment_types(type_id),
    UNIQUE (account_id,garment_id),
    CHECK (btrim(name)<>'' AND btrim(color)<>'' AND version>0 AND jsonb_typeof(attributes)='object'),
    CHECK (archived_at IS NULL OR deleted_at IS NULL)
);
COMMENT ON TABLE garments IS 'Trang phục';
COMMENT ON COLUMN garments.garment_id IS 'Mã trang phục.';
COMMENT ON COLUMN garments.account_id IS 'Chủ tủ đồ.';
COMMENT ON COLUMN garments.type_id IS 'Loại trang phục đã chọn.';
COMMENT ON COLUMN garments.name IS 'Tên trang phục do người dùng xác nhận.';
COMMENT ON COLUMN garments.color IS 'Màu đã xác nhận.';
COMMENT ON COLUMN garments.attributes IS 'Thuộc tính đã duyệt như chất liệu, kiểu dáng.';
COMMENT ON COLUMN garments.available IS 'Món hiện có thể mặc.';
COMMENT ON COLUMN garments.archived_at IS 'Thời điểm đưa vào lưu trữ.';
COMMENT ON COLUMN garments.deleted_at IS 'Thời điểm xóa khỏi tủ.';
COMMENT ON COLUMN garments.version IS 'Phiên bản để phát hiện cập nhật đồng thời.';
COMMENT ON COLUMN garments.updated_at IS 'Thời điểm thay đổi.';

-- 10. Ảnh trang phục
CREATE TABLE garment_images (
    image_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    garment_id uuid NOT NULL,
    storage_key text NOT NULL UNIQUE,
    purpose text NOT NULL,
    analysis_status text DEFAULT 'pending' NOT NULL,
    suggested_attributes jsonb,
    uploaded_at timestamptz DEFAULT now() NOT NULL,
    FOREIGN KEY (garment_id) REFERENCES garments(garment_id),
    CHECK (btrim(storage_key)<>'' AND btrim(purpose)<>''),
    CHECK (analysis_status IN ('pending','ready','failed','skipped')),
    CHECK (suggested_attributes IS NULL OR jsonb_typeof(suggested_attributes)='object')
);
COMMENT ON TABLE garment_images IS 'Ảnh trang phục';
COMMENT ON COLUMN garment_images.image_id IS 'Mã ảnh.';
COMMENT ON COLUMN garment_images.garment_id IS 'Trang phục được minh họa.';
COMMENT ON COLUMN garment_images.storage_key IS 'Khóa đối tượng trong kho ảnh riêng.';
COMMENT ON COLUMN garment_images.purpose IS 'Mục đích sử dụng ảnh.';
COMMENT ON COLUMN garment_images.analysis_status IS 'pending, ready, failed hoặc skipped.';
COMMENT ON COLUMN garment_images.suggested_attributes IS 'Thuộc tính AI đề xuất để người dùng duyệt.';
COMMENT ON COLUMN garment_images.uploaded_at IS 'Thời điểm tải lên.';

-- 11. Hoàn cảnh phối đồ
CREATE TABLE occasions (
    occasion_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name text NOT NULL,
    description text,
    active boolean DEFAULT true NOT NULL,
    CHECK (btrim(name)<>'')
);
COMMENT ON TABLE occasions IS 'Hoàn cảnh phối đồ';
COMMENT ON COLUMN occasions.occasion_id IS 'Mã định danh danh mục.';
COMMENT ON COLUMN occasions.name IS 'Tên hiển thị.';
COMMENT ON COLUMN occasions.description IS 'Mô tả phạm vi áp dụng.';
COMMENT ON COLUMN occasions.active IS 'Được phép chọn cho dữ liệu mới.';

-- 12. Lần gợi ý phối đồ
CREATE TABLE recommendations (
    recommendation_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    account_id uuid NOT NULL,
    occasion_id uuid NOT NULL,
    mode text DEFAULT 'initial' NOT NULL,
    source_outfit_id uuid,
    swap_slot text,
    instruction text,
    status text DEFAULT 'building' NOT NULL,
    empty_reason text,
    request_key uuid NOT NULL,
    requested_at timestamptz DEFAULT now() NOT NULL,
    FOREIGN KEY (account_id) REFERENCES wardrobes(account_id),
    FOREIGN KEY (occasion_id) REFERENCES occasions(occasion_id),
    UNIQUE (account_id,recommendation_id),
    UNIQUE (account_id,request_key),
    CHECK (status IN ('building','ready','empty')),
    CHECK ((status='empty' AND nullif(btrim(empty_reason),'') IS NOT NULL) OR (status<>'empty' AND empty_reason IS NULL)),
    CHECK ((mode='initial' AND source_outfit_id IS NULL AND swap_slot IS NULL AND instruction IS NULL) OR (mode='swap' AND source_outfit_id IS NOT NULL AND nullif(btrim(swap_slot),'') IS NOT NULL AND instruction IS NULL) OR (mode='regenerate' AND source_outfit_id IS NOT NULL AND swap_slot IS NULL AND nullif(btrim(instruction),'') IS NOT NULL))
);
COMMENT ON TABLE recommendations IS 'Lần gợi ý phối đồ';
COMMENT ON COLUMN recommendations.recommendation_id IS 'Mã lần gợi ý.';
COMMENT ON COLUMN recommendations.account_id IS 'Tủ đồ dùng cho lần chạy.';
COMMENT ON COLUMN recommendations.occasion_id IS 'Hoàn cảnh được chọn.';
COMMENT ON COLUMN recommendations.mode IS 'initial, swap hoặc regenerate.';
COMMENT ON COLUMN recommendations.source_outfit_id IS 'Bộ gốc của lần tinh chỉnh.';
COMMENT ON COLUMN recommendations.swap_slot IS 'Vị trí cần đổi, chỉ dùng cho swap.';
COMMENT ON COLUMN recommendations.instruction IS 'Chỉ dẫn mới, dùng cho regenerate.';
COMMENT ON COLUMN recommendations.status IS 'building, ready hoặc empty.';
COMMENT ON COLUMN recommendations.empty_reason IS 'Lý do khi không có bộ phù hợp.';
COMMENT ON COLUMN recommendations.request_key IS 'Khóa chống gửi lặp theo tài khoản.';
COMMENT ON COLUMN recommendations.requested_at IS 'Thời điểm ghi nhận yêu cầu.';

-- 13. Ngữ cảnh tại thời điểm gợi ý
CREATE TABLE context_snapshots (
    recommendation_id uuid PRIMARY KEY,
    context jsonb NOT NULL,
    candidate_data jsonb NOT NULL,
    wardrobe_version integer NOT NULL,
    preference_version integer,
    policy_version text NOT NULL,
    captured_at timestamptz DEFAULT now() NOT NULL,
    FOREIGN KEY (recommendation_id) REFERENCES recommendations(recommendation_id),
    CHECK (wardrobe_version>0 AND (preference_version IS NULL OR preference_version>0)),
    CHECK (jsonb_typeof(context)='object' AND jsonb_typeof(candidate_data)='array' AND btrim(policy_version)<>'')
);
COMMENT ON TABLE context_snapshots IS 'Ngữ cảnh tại thời điểm gợi ý';
COMMENT ON COLUMN context_snapshots.recommendation_id IS 'Lần gợi ý tương ứng.';
COMMENT ON COLUMN context_snapshots.context IS 'Hoàn cảnh, dữ kiện thời tiết và điều kiện áp dụng.';
COMMENT ON COLUMN context_snapshots.candidate_data IS 'Các món, thuộc tính và điều kiện lọc tại thời điểm chạy.';
COMMENT ON COLUMN context_snapshots.wardrobe_version IS 'Phiên bản tủ.';
COMMENT ON COLUMN context_snapshots.preference_version IS 'Phiên bản sở thích nếu đã cá nhân hóa.';
COMMENT ON COLUMN context_snapshots.policy_version IS 'Phiên bản chính sách gợi ý.';
COMMENT ON COLUMN context_snapshots.captured_at IS 'Thời điểm chụp dữ liệu.';

-- 14. Bộ phối
CREATE TABLE outfits (
    outfit_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    account_id uuid NOT NULL,
    recommendation_id uuid NOT NULL,
    rank integer NOT NULL,
    score numeric(12,6) NOT NULL,
    explanation text NOT NULL,
    FOREIGN KEY (account_id,recommendation_id) REFERENCES recommendations(account_id,recommendation_id),
    UNIQUE (recommendation_id,rank),
    UNIQUE (account_id,outfit_id),
    CHECK (rank BETWEEN 1 AND 3 AND btrim(explanation)<>'')
);
COMMENT ON TABLE outfits IS 'Bộ phối';
COMMENT ON COLUMN outfits.outfit_id IS 'Mã bộ phối.';
COMMENT ON COLUMN outfits.account_id IS 'Chủ sở hữu, cùng khóa ghép với lần chạy.';
COMMENT ON COLUMN outfits.recommendation_id IS 'Lần gợi ý tạo bộ này.';
COMMENT ON COLUMN outfits.rank IS 'Thứ hạng từ 1 đến 3.';
COMMENT ON COLUMN outfits.score IS 'Điểm xếp hạng.';
COMMENT ON COLUMN outfits.explanation IS 'Lý do gợi ý dựa trên dữ kiện.';

-- 15. Thành phần bộ phối
CREATE TABLE outfit_items (
    outfit_id uuid NOT NULL,
    slot text NOT NULL,
    account_id uuid NOT NULL,
    garment_id uuid NOT NULL,
    garment_snapshot jsonb NOT NULL,
    PRIMARY KEY (outfit_id,slot),
    FOREIGN KEY (account_id,outfit_id) REFERENCES outfits(account_id,outfit_id),
    FOREIGN KEY (account_id,garment_id) REFERENCES garments(account_id,garment_id),
    UNIQUE (outfit_id,garment_id),
    CHECK (btrim(slot)<>'' AND jsonb_typeof(garment_snapshot)='object')
);
COMMENT ON TABLE outfit_items IS 'Thành phần bộ phối';
COMMENT ON COLUMN outfit_items.outfit_id IS 'Bộ phối chứa thành phần.';
COMMENT ON COLUMN outfit_items.slot IS 'Vị trí trong bộ, ví dụ top hoặc bottom.';
COMMENT ON COLUMN outfit_items.account_id IS 'Tài khoản sở hữu cả bộ và món.';
COMMENT ON COLUMN outfit_items.garment_id IS 'Trang phục tại vị trí này.';
COMMENT ON COLUMN outfit_items.garment_snapshot IS 'Tên, loại, màu và thuộc tính khi tạo bộ.';

-- 16. Chọn hoặc bỏ qua gợi ý
CREATE TABLE outfit_decisions (
    decision_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    account_id uuid NOT NULL,
    outfit_id uuid NOT NULL,
    action text NOT NULL,
    decided_at timestamptz DEFAULT now() NOT NULL,
    request_key uuid NOT NULL,
    FOREIGN KEY (account_id,outfit_id) REFERENCES outfits(account_id,outfit_id),
    UNIQUE (account_id,request_key),
    CHECK (action IN ('selected','skipped'))
);
COMMENT ON TABLE outfit_decisions IS 'Chọn hoặc bỏ qua gợi ý';
COMMENT ON COLUMN outfit_decisions.decision_id IS 'Mã bản ghi.';
COMMENT ON COLUMN outfit_decisions.account_id IS 'Chủ sở hữu bộ phối.';
COMMENT ON COLUMN outfit_decisions.outfit_id IS 'Bộ phối tương ứng.';
COMMENT ON COLUMN outfit_decisions.action IS 'selected khi chọn, skipped khi bỏ qua.';
COMMENT ON COLUMN outfit_decisions.decided_at IS 'Thời điểm quyết định.';
COMMENT ON COLUMN outfit_decisions.request_key IS 'Mã chống ghi trùng khi gửi lại.';

-- 17. Lịch sử mặc
CREATE TABLE wear_logs (
    wear_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    account_id uuid NOT NULL,
    outfit_id uuid NOT NULL,
    worn_at timestamptz NOT NULL,
    confirmed_at timestamptz DEFAULT now() NOT NULL,
    request_key uuid NOT NULL,
    FOREIGN KEY (account_id,outfit_id) REFERENCES outfits(account_id,outfit_id),
    UNIQUE (account_id,request_key),
    CHECK (worn_at<=confirmed_at)
);
COMMENT ON TABLE wear_logs IS 'Lịch sử mặc';
COMMENT ON COLUMN wear_logs.wear_id IS 'Mã bản ghi.';
COMMENT ON COLUMN wear_logs.account_id IS 'Chủ sở hữu bộ phối.';
COMMENT ON COLUMN wear_logs.outfit_id IS 'Bộ phối tương ứng.';
COMMENT ON COLUMN wear_logs.worn_at IS 'Thời điểm thực tế đã mặc.';
COMMENT ON COLUMN wear_logs.confirmed_at IS 'Thời điểm xác nhận.';
COMMENT ON COLUMN wear_logs.request_key IS 'Mã chống ghi trùng khi gửi lại.';

-- 18. Phản hồi về bộ phối
CREATE TABLE feedback (
    feedback_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    account_id uuid NOT NULL,
    outfit_id uuid NOT NULL,
    feedback_type text NOT NULL,
    content text,
    submitted_at timestamptz DEFAULT now() NOT NULL,
    request_key uuid NOT NULL,
    FOREIGN KEY (account_id,outfit_id) REFERENCES outfits(account_id,outfit_id),
    UNIQUE (account_id,request_key),
    CHECK (btrim(feedback_type)<>'')
);
COMMENT ON TABLE feedback IS 'Phản hồi về bộ phối';
COMMENT ON COLUMN feedback.feedback_id IS 'Mã bản ghi.';
COMMENT ON COLUMN feedback.account_id IS 'Chủ sở hữu bộ phối.';
COMMENT ON COLUMN feedback.outfit_id IS 'Bộ phối tương ứng.';
COMMENT ON COLUMN feedback.feedback_type IS 'Loại phản hồi có cấu trúc.';
COMMENT ON COLUMN feedback.content IS 'Nội dung bổ sung tùy chọn.';
COMMENT ON COLUMN feedback.submitted_at IS 'Thời điểm gửi.';
COMMENT ON COLUMN feedback.request_key IS 'Mã chống ghi trùng khi gửi lại.';

-- 19. Lựa chọn bị chặn
CREATE TABLE blocked_choices (
    block_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    account_id uuid NOT NULL,
    garment_id uuid,
    type_id uuid,
    blocked_at timestamptz DEFAULT now() NOT NULL,
    unblocked_at timestamptz,
    FOREIGN KEY (account_id) REFERENCES user_profiles(account_id),
    FOREIGN KEY (account_id,garment_id) REFERENCES garments(account_id,garment_id),
    FOREIGN KEY (type_id) REFERENCES garment_types(type_id),
    CHECK (num_nonnulls(garment_id,type_id)=1),
    CHECK (unblocked_at IS NULL OR unblocked_at>=blocked_at)
);
COMMENT ON TABLE blocked_choices IS 'Lựa chọn bị chặn';
COMMENT ON COLUMN blocked_choices.block_id IS 'Mã lượt chặn.';
COMMENT ON COLUMN blocked_choices.account_id IS 'Chủ hồ sơ đang áp dụng lựa chọn.';
COMMENT ON COLUMN blocked_choices.garment_id IS 'Món thuộc tủ của chính người dùng.';
COMMENT ON COLUMN blocked_choices.type_id IS 'Loại bị chặn nếu chặn theo loại.';
COMMENT ON COLUMN blocked_choices.blocked_at IS 'Thời điểm áp dụng.';
COMMENT ON COLUMN blocked_choices.unblocked_at IS 'Để trống khi còn chặn.';

-- 20. Hồ sơ sở thích suy luận
CREATE TABLE preference_profiles (
    account_id uuid NOT NULL,
    version integer NOT NULL,
    scores jsonb DEFAULT '{}' NOT NULL,
    evidence jsonb DEFAULT '[]' NOT NULL,
    learn_from timestamptz NOT NULL,
    is_current boolean DEFAULT true NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    PRIMARY KEY (account_id,version),
    FOREIGN KEY (account_id) REFERENCES user_profiles(account_id),
    CHECK (version>0 AND jsonb_typeof(scores)='object' AND jsonb_typeof(evidence)='array')
);
COMMENT ON TABLE preference_profiles IS 'Hồ sơ sở thích suy luận';
COMMENT ON COLUMN preference_profiles.account_id IS 'Tài khoản sở hữu hồ sơ.';
COMMENT ON COLUMN preference_profiles.version IS 'Số phiên bản tăng dần theo tài khoản.';
COMMENT ON COLUMN preference_profiles.scores IS 'Bản đồ điểm sở thích theo thuộc tính.';
COMMENT ON COLUMN preference_profiles.evidence IS 'Danh sách mã sự kiện làm căn cứ.';
COMMENT ON COLUMN preference_profiles.learn_from IS 'Mốc bắt đầu xét dữ liệu học.';
COMMENT ON COLUMN preference_profiles.is_current IS 'Đánh dấu phiên bản đang áp dụng.';
COMMENT ON COLUMN preference_profiles.created_at IS 'Thời điểm sinh phiên bản.';
-- Liên kết bộ gốc được tạo sau vì lần gợi ý và bộ phối tham chiếu lẫn nhau.
ALTER TABLE recommendations ADD CONSTRAINT fk_source_outfit
  FOREIGN KEY (account_id,source_outfit_id) REFERENCES outfits(account_id,outfit_id);

CREATE UNIQUE INDEX uq_login_name ON accounts (lower(btrim(login_name)));
CREATE UNIQUE INDEX uq_type_name ON garment_types (lower(btrim(name)));
CREATE UNIQUE INDEX uq_occasion_name ON occasions (lower(btrim(name)));
CREATE INDEX ix_session_active ON auth_sessions(account_id,expires_at) WHERE revoked_at IS NULL;
CREATE INDEX ix_consent_latest ON consent_records(account_id,purpose,recorded_at DESC,record_id DESC);
CREATE INDEX ix_request_queue ON data_requests(status,requested_at);
CREATE INDEX ix_request_session ON data_requests(account_id,session_id);
CREATE INDEX ix_admin_history ON admin_audit_logs(admin_id,occurred_at DESC);
CREATE INDEX ix_garment_lookup ON garments(account_id,type_id,lower(name)) WHERE deleted_at IS NULL;
CREATE INDEX ix_image_garment ON garment_images(garment_id);
CREATE INDEX ix_recent_runs ON recommendations(account_id,requested_at DESC);
CREATE INDEX ix_source ON recommendations(account_id,source_outfit_id) WHERE source_outfit_id IS NOT NULL;
CREATE INDEX ix_items_garment ON outfit_items(account_id,garment_id);
CREATE INDEX ix_decisions ON outfit_decisions(account_id,outfit_id,decided_at DESC);
CREATE INDEX ix_worn ON wear_logs(account_id,worn_at DESC);
CREATE INDEX ix_feedback ON feedback(account_id,outfit_id,submitted_at DESC);
CREATE UNIQUE INDEX uq_block_item ON blocked_choices(account_id,garment_id)
  WHERE unblocked_at IS NULL AND garment_id IS NOT NULL;
CREATE UNIQUE INDEX uq_block_type ON blocked_choices(account_id,type_id)
  WHERE unblocked_at IS NULL AND type_id IS NOT NULL;
CREATE UNIQUE INDEX uq_current_preference ON preference_profiles(account_id) WHERE is_current;

CREATE VIEW current_consents AS
 SELECT DISTINCT ON (account_id,purpose) account_id,purpose,granted,notice_version,recorded_at,record_id
 FROM consent_records ORDER BY account_id,purpose,recorded_at DESC,record_id DESC;

CREATE VIEW eligible_garments AS
 SELECT g.* FROM garments g
 WHERE g.available AND g.archived_at IS NULL AND g.deleted_at IS NULL
 AND NOT EXISTS (
   SELECT 1 FROM blocked_choices b WHERE b.account_id=g.account_id
   AND b.unblocked_at IS NULL AND (b.garment_id=g.garment_id OR b.type_id=g.type_id)
 );

-- Chỉ backend đã xác thực được phép truy cập schema.
-- Chống nhầm quyền nghiệp vụ, không sử dụng biến phiên làm chứng cứ đăng nhập.
-- Máy chủ đặt mã quản trị viên từ phiên tin cậy trong giao dịch thay đổi:
-- SELECT set_config('ai_stylist.admin_id','<UUID quản trị viên>',true);
CREATE FUNCTION audit_change() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,ai_stylist AS $$
DECLARE actor uuid:=nullif(current_setting('ai_stylist.admin_id',true),'')::uuid;
        object_id uuid; operation text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM accounts WHERE account_id=actor AND role='admin'
                 AND status='active' FOR SHARE) THEN
    RAISE EXCEPTION 'Cần quyền quản trị' USING ERRCODE='42501';
  END IF;
  IF TG_TABLE_NAME='accounts' THEN
    IF NEW.role<>'user' OR OLD.role<>'user' THEN
      RAISE EXCEPTION 'Chỉ quản lý trạng thái tài khoản người dùng' USING ERRCODE='42501';
    END IF;
    object_id:=NEW.account_id;
    operation:=CASE WHEN NEW.status='locked' THEN 'lock' ELSE 'unlock' END;
    IF NEW.status='locked' THEN
      UPDATE auth_sessions SET revoked_at=clock_timestamp()
      WHERE account_id=NEW.account_id AND revoked_at IS NULL;
    END IF;
  ELSE
    IF TG_TABLE_NAME='garment_types' THEN object_id:=NEW.type_id;
    ELSE object_id:=NEW.occasion_id; END IF;
    operation:=CASE WHEN TG_OP='INSERT' THEN 'create'
                    WHEN OLD.active AND NOT NEW.active THEN 'deactivate' ELSE 'update' END;
  END IF;
  INSERT INTO admin_audit_logs(admin_id,action,entity_type,entity_id)
  VALUES (actor,operation,TG_TABLE_NAME,object_id);
  RETURN NEW;
END $$;
CREATE TRIGGER audit_status AFTER UPDATE OF status ON accounts
 FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION audit_change();
CREATE TRIGGER audit_type AFTER INSERT OR UPDATE ON garment_types FOR EACH ROW EXECUTE FUNCTION audit_change();
CREATE TRIGGER audit_occasion AFTER INSERT OR UPDATE ON occasions FOR EACH ROW EXECUTE FUNCTION audit_change();

CREATE FUNCTION validate_session() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,ai_stylist AS $$
BEGIN
  IF TG_OP='UPDATE' AND (NEW.account_id<>OLD.account_id OR
       (OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS DISTINCT FROM OLD.revoked_at)) THEN
    RAISE EXCEPTION 'Không được đổi chủ hoặc phục hồi phiên đã thu hồi';
  END IF;
  IF NEW.revoked_at IS NULL AND (NEW.last_auth_at>clock_timestamp()
      OR NEW.expires_at<=clock_timestamp()
      OR NOT EXISTS (SELECT 1 FROM accounts WHERE account_id=NEW.account_id AND status='active' FOR SHARE))
  THEN RAISE EXCEPTION 'Phiên không hợp lệ hoặc tài khoản bị khóa' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER check_session BEFORE INSERT OR UPDATE ON auth_sessions FOR EACH ROW EXECUTE FUNCTION validate_session();

CREATE FUNCTION validate_request() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,ai_stylist AS $$
BEGIN
  IF TG_OP='UPDATE' THEN
    IF (NEW.request_id,NEW.session_id,NEW.account_id,NEW.request_key,NEW.request_type,NEW.scope,NEW.requested_at)
       IS DISTINCT FROM (OLD.request_id,OLD.session_id,OLD.account_id,OLD.request_key,OLD.request_type,OLD.scope,OLD.requested_at)
    THEN RAISE EXCEPTION 'Yêu cầu đã tiếp nhận chỉ được cập nhật tiến độ'; END IF;
    RETURN NEW;
  END IF;
  NEW.requested_at:=clock_timestamp();
  IF NEW.status<>'received' OR NOT EXISTS(
    SELECT 1 FROM accounts a JOIN auth_sessions s USING(account_id)
    WHERE a.account_id=NEW.account_id AND s.session_id=NEW.session_id AND a.status='active'
      AND s.revoked_at IS NULL AND s.expires_at>NEW.requested_at
      AND s.last_auth_at BETWEEN NEW.requested_at-interval '10 minutes' AND NEW.requested_at
    FOR SHARE OF a,s
  ) THEN RAISE EXCEPTION 'Cần phiên đúng chủ và xác thực gần đây' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER check_request BEFORE INSERT OR UPDATE ON data_requests FOR EACH ROW EXECUTE FUNCTION validate_request();

CREATE FUNCTION no_rewrite() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Bản ghi đã lưu, hãy thêm phiên bản mới'; END $$;
CREATE TRIGGER consent_history BEFORE UPDATE ON consent_records FOR EACH ROW EXECUTE FUNCTION no_rewrite();
CREATE TRIGGER audit_history BEFORE UPDATE ON admin_audit_logs FOR EACH ROW EXECUTE FUNCTION no_rewrite();

CREATE FUNCTION check_garment() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,ai_stylist AS $$
BEGIN
  IF TG_OP='UPDATE' THEN
    IF NEW.account_id<>OLD.account_id OR NEW.garment_id<>OLD.garment_id OR OLD.deleted_at IS NOT NULL
    THEN RAISE EXCEPTION 'Không được đổi chủ, đổi mã hoặc sửa món đã xóa'; END IF;
    NEW.version:=OLD.version+1;
  END IF;
  IF TG_OP='INSERT' OR NEW.type_id<>OLD.type_id THEN
    IF NOT EXISTS(SELECT 1 FROM garment_types WHERE type_id=NEW.type_id AND active FOR SHARE)
    THEN RAISE EXCEPTION 'Loại trang phục không còn khả dụng'; END IF;
  END IF;
  NEW.updated_at:=clock_timestamp();
  RETURN NEW;
END $$;
CREATE TRIGGER validate_garment BEFORE INSERT OR UPDATE ON garments FOR EACH ROW EXECUTE FUNCTION check_garment();
CREATE FUNCTION bump_wardrobe() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,ai_stylist AS $$
BEGIN
  UPDATE wardrobes SET version=version+1,updated_at=clock_timestamp()
  WHERE account_id=COALESCE(NEW.account_id,OLD.account_id);
  RETURN NULL;
END $$;
CREATE TRIGGER increment_version AFTER INSERT OR UPDATE OR DELETE ON garments FOR EACH ROW EXECUTE FUNCTION bump_wardrobe();

-- Kết quả chỉ được thêm trong lúc building. Dùng giao dịch ngắn khi công bố.
CREATE FUNCTION building_only() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,ai_stylist AS $$
DECLARE run_id uuid;
BEGIN
  IF TG_TABLE_NAME='outfit_items' THEN
    SELECT recommendation_id INTO run_id FROM outfits WHERE outfit_id=NEW.outfit_id;
  ELSE run_id:=NEW.recommendation_id; END IF;
  IF NOT EXISTS (SELECT 1 FROM recommendations WHERE recommendation_id=run_id AND status='building' FOR UPDATE)
  THEN RAISE EXCEPTION 'Lần gợi ý không còn mở'; END IF;
  IF TG_TABLE_NAME='outfit_items' THEN
    SELECT jsonb_build_object('name',g.name,'color',g.color,'type_id',g.type_id,'attributes',g.attributes)
      INTO NEW.garment_snapshot FROM eligible_garments g
      WHERE g.garment_id=NEW.garment_id AND g.account_id=NEW.account_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Món sai chủ, không khả dụng hoặc đã bị chặn'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER write_snapshot BEFORE INSERT ON context_snapshots FOR EACH ROW EXECUTE FUNCTION building_only();
CREATE TRIGGER write_outfit BEFORE INSERT ON outfits FOR EACH ROW EXECUTE FUNCTION building_only();
CREATE TRIGGER write_item BEFORE INSERT ON outfit_items FOR EACH ROW EXECUTE FUNCTION building_only();
CREATE TRIGGER freeze_snapshot BEFORE UPDATE ON context_snapshots FOR EACH ROW EXECUTE FUNCTION no_rewrite();
CREATE TRIGGER freeze_outfit BEFORE UPDATE ON outfits FOR EACH ROW EXECUTE FUNCTION no_rewrite();
CREATE TRIGGER freeze_item BEFORE UPDATE ON outfit_items FOR EACH ROW EXECUTE FUNCTION no_rewrite();

CREATE FUNCTION check_run() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,ai_stylist AS $$
DECLARE total integer;
BEGIN
  IF TG_OP='INSERT' THEN
    IF NEW.status<>'building' THEN RAISE EXCEPTION 'Khởi tạo ở trạng thái building'; END IF;
    IF NOT EXISTS(SELECT 1 FROM occasions WHERE occasion_id=NEW.occasion_id AND active FOR SHARE)
    THEN RAISE EXCEPTION 'Hoàn cảnh không khả dụng'; END IF;
    IF NEW.source_outfit_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM outfits o JOIN recommendations r USING(recommendation_id)
      WHERE o.outfit_id=NEW.source_outfit_id AND o.account_id=NEW.account_id AND r.status='ready')
    THEN RAISE EXCEPTION 'Bộ gốc không hợp lệ'; END IF;
    IF NEW.mode='swap' AND NOT EXISTS(SELECT 1 FROM outfit_items
        WHERE outfit_id=NEW.source_outfit_id AND slot=NEW.swap_slot)
    THEN RAISE EXCEPTION 'Vị trí cần thay không tồn tại'; END IF;
    RETURN NEW;
  END IF;
  IF OLD.status<>'building' OR NEW.status='building' OR
    (to_jsonb(NEW)-'status'-'empty_reason') IS DISTINCT FROM (to_jsonb(OLD)-'status'-'empty_reason')
  THEN RAISE EXCEPTION 'Chỉ được công bố kết quả một lần'; END IF;
  IF NOT EXISTS(SELECT 1 FROM context_snapshots WHERE recommendation_id=NEW.recommendation_id)
  THEN RAISE EXCEPTION 'Thiếu bản chụp ngữ cảnh'; END IF;
  SELECT count(*) INTO total FROM outfits WHERE recommendation_id=NEW.recommendation_id;
  IF (NEW.status='empty' AND total<>0) OR (NEW.status='ready' AND total NOT BETWEEN 1 AND 3)
  THEN RAISE EXCEPTION 'Số bộ không khớp trạng thái'; END IF;
  IF EXISTS(SELECT 1 FROM outfits o WHERE o.recommendation_id=NEW.recommendation_id AND
    (NOT EXISTS(SELECT 1 FROM outfit_items i WHERE i.outfit_id=o.outfit_id) OR
     EXISTS(SELECT 1 FROM outfit_items i WHERE i.outfit_id=o.outfit_id AND NOT EXISTS(
      SELECT 1 FROM eligible_garments g WHERE g.garment_id=i.garment_id AND g.account_id=o.account_id))))
  THEN RAISE EXCEPTION 'Bộ rỗng hoặc có món không đủ điều kiện'; END IF;
  IF NEW.mode='swap' AND EXISTS (
    SELECT 1 FROM outfits o WHERE o.recommendation_id=NEW.recommendation_id AND EXISTS (
      SELECT 1 FROM (SELECT slot,garment_id FROM outfit_items WHERE outfit_id=NEW.source_outfit_id) orig
      FULL JOIN (SELECT slot,garment_id FROM outfit_items WHERE outfit_id=o.outfit_id) repl USING(slot)
      WHERE orig.garment_id IS NULL OR repl.garment_id IS NULL OR
      ((slot=NEW.swap_slot) <> (orig.garment_id<>repl.garment_id))
    )
  ) THEN RAISE EXCEPTION 'Chỉ được thay đúng một món tại vị trí đã chọn'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validate_run BEFORE INSERT OR UPDATE ON recommendations FOR EACH ROW EXECUTE FUNCTION check_run();

CREATE FUNCTION event_on_ready() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,ai_stylist AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM outfits o JOIN recommendations r USING(recommendation_id)
    WHERE o.account_id=NEW.account_id AND o.outfit_id=NEW.outfit_id AND r.status='ready')
  THEN RAISE EXCEPTION 'Bộ phối chưa công bố hoặc sai chủ'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER decision_ready BEFORE INSERT OR UPDATE ON outfit_decisions FOR EACH ROW EXECUTE FUNCTION event_on_ready();
CREATE TRIGGER wear_ready BEFORE INSERT OR UPDATE ON wear_logs FOR EACH ROW EXECUTE FUNCTION event_on_ready();
CREATE TRIGGER feedback_ready BEFORE INSERT OR UPDATE ON feedback FOR EACH ROW EXECUTE FUNCTION event_on_ready();
REVOKE ALL ON ALL TABLES IN SCHEMA ai_stylist FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA ai_stylist FROM PUBLIC;


COMMIT;
