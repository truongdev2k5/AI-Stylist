-- Chạy sau AI-Stylist-PostgreSQL.sql trên CSDL thử nghiệm mới, bằng vai trò sở hữu.
-- Tự hoàn tác dữ liệu thử. Bộ đếm identity có thể tăng sau ROLLBACK.
BEGIN;
SET LOCAL search_path TO ai_stylist,pg_catalog;
DO $tests$
DECLARE
  admin uuid:=gen_random_uuid(); u uuid:=gen_random_uuid(); other uuid:=gen_random_uuid();
  sid uuid:=gen_random_uuid(); typ uuid:=gen_random_uuid(); occ uuid:=gen_random_uuid();
  a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); x uuid:=gen_random_uuid();
  run uuid:=gen_random_uuid(); changed uuid:=gen_random_uuid(); emptyrun uuid:=gen_random_uuid();
  outfit uuid:=gen_random_uuid(); revised uuid:=gen_random_uuid(); key1 uuid:=gen_random_uuid();
BEGIN
  INSERT INTO accounts(account_id,auth_issuer,auth_subject,login_name,role) VALUES
    (admin,'test','admin','demo-admin','admin'),(u,'test','u','demo-user','user'),(other,'test','other','demo-other','user');
  INSERT INTO user_profiles(account_id,display_name) VALUES (u,'An'),(other,'Bình');
  INSERT INTO wardrobes(account_id) VALUES (u),(other);
  PERFORM set_config('ai_stylist.admin_id',u::text,true);
  BEGIN
    INSERT INTO garment_types(name) VALUES ('Loại trái phép');
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Thiếu kiểm tra quyền quản trị';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('ai_stylist.admin_id',admin::text,true);
  INSERT INTO garment_types(type_id,name) VALUES (typ,'Trang phục mẫu');
  INSERT INTO occasions(occasion_id,name) VALUES (occ,'Đi làm');
  INSERT INTO auth_sessions(session_id,account_id,created_at,last_auth_at,expires_at)
    VALUES (sid,u,now()-interval '1 hour',now()-interval '15 minutes',now()+interval '1 hour');
  BEGIN
    INSERT INTO data_requests(account_id,session_id,request_type,scope,request_key) VALUES(u,sid,'delete','{"all":true}',key1);
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Chấp nhận xác thực đã cũ';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE auth_sessions SET last_auth_at=clock_timestamp() WHERE session_id=sid;
  INSERT INTO data_requests(account_id,session_id,request_type,scope,request_key) VALUES(u,sid,'export','{"all":true}',key1);
  BEGIN
    INSERT INTO data_requests(account_id,session_id,request_type,scope,request_key) VALUES(u,sid,'export','{"all":true}',key1);
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Gửi trùng yêu cầu';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN
    INSERT INTO data_requests(account_id,session_id,request_type,scope,request_key) VALUES(other,sid,'delete','{"all":true}',gen_random_uuid());
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Sai chủ phiên';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  INSERT INTO consent_records(account_id,purpose,notice_version,granted) VALUES(u,'image','1',true),(u,'image','1',false);
  IF (SELECT granted FROM current_consents WHERE account_id=u AND purpose='image') IS DISTINCT FROM false
    THEN RAISE EXCEPTION 'Sai trạng thái rút đồng ý'; END IF;
  INSERT INTO garments(garment_id,account_id,type_id,name,color) VALUES
     (a,u,typ,'Áo sơ mi','Trắng'),(b,u,typ,'Quần','Đen'),(c,u,typ,'Áo khác','Xanh'),(x,other,typ,'Áo của Bình','Nâu');
  INSERT INTO blocked_choices(account_id,garment_id) VALUES (u,c);
  UPDATE garments SET archived_at=clock_timestamp() WHERE garment_id=b;
  IF (SELECT count(*) FROM eligible_garments WHERE account_id=u)<>1 THEN RAISE EXCEPTION 'Lọc sai tủ'; END IF;
  UPDATE garments SET archived_at=NULL WHERE garment_id=b;
  INSERT INTO recommendations(recommendation_id,account_id,occasion_id,request_key) VALUES(run,u,occ,gen_random_uuid());
  INSERT INTO context_snapshots(recommendation_id,context,candidate_data,wardrobe_version,policy_version)
    SELECT run,'{"occasion":"work"}',jsonb_agg(to_jsonb(g)),w.version,'v1' FROM eligible_garments g JOIN wardrobes w USING(account_id)
    WHERE g.account_id=u GROUP BY w.version;
  INSERT INTO outfits(outfit_id,account_id,recommendation_id,rank,score,explanation)
    VALUES(outfit,u,run,1,0.8,'Phù hợp hoàn cảnh đi làm');
  BEGIN
    INSERT INTO outfits(account_id,recommendation_id,rank,score,explanation) VALUES(u,run,4,0.3,'Thử giới hạn');
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Cho phép hạng 4';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    UPDATE recommendations SET status='ready' WHERE recommendation_id=run;
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Cho phép bộ thiếu món';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  BEGIN
    INSERT INTO outfit_items(account_id,outfit_id,slot,garment_id) VALUES (u,outfit,'top',x);
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Ghép chéo chủ sở hữu';
  EXCEPTION WHEN raise_exception OR foreign_key_violation THEN NULL; END;
  BEGIN
    INSERT INTO outfit_items(account_id,outfit_id,slot,garment_id) VALUES (u,outfit,'top',c);
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Chọn được món đang chặn';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  INSERT INTO outfit_items(account_id,outfit_id,slot,garment_id) VALUES (u,outfit,'top',a),(u,outfit,'bottom',b);
  UPDATE recommendations SET status='ready' WHERE recommendation_id=run;
  INSERT INTO outfit_decisions(account_id,outfit_id,action,request_key) VALUES (u,outfit,'selected',gen_random_uuid());
  IF EXISTS(SELECT 1 FROM wear_logs WHERE account_id=u) THEN RAISE EXCEPTION 'Tự ghi nhận đã mặc'; END IF;
  INSERT INTO wear_logs(account_id,outfit_id,worn_at,request_key) VALUES(u,outfit,now(),gen_random_uuid());
  INSERT INTO feedback(account_id,outfit_id,feedback_type,request_key) VALUES(u,outfit,'like',gen_random_uuid());
  BEGIN
    INSERT INTO feedback(account_id,outfit_id,feedback_type,request_key) VALUES(other,outfit,'like',gen_random_uuid());
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Gửi phản hồi cho bộ của người khác';
  EXCEPTION WHEN raise_exception OR foreign_key_violation THEN NULL; END;
  UPDATE blocked_choices SET unblocked_at=clock_timestamp() WHERE account_id=u AND garment_id=c;
  INSERT INTO recommendations(recommendation_id,account_id,occasion_id,request_key,mode,source_outfit_id,swap_slot)
    VALUES(changed,u,occ,gen_random_uuid(),'swap',outfit,'top');
  INSERT INTO context_snapshots(recommendation_id,context,candidate_data,wardrobe_version,policy_version)
    SELECT changed,'{}',jsonb_agg(to_jsonb(g)),w.version,'v1' FROM eligible_garments g JOIN wardrobes w USING(account_id)
    WHERE g.account_id=u GROUP BY w.version;
  INSERT INTO outfits(outfit_id,account_id,recommendation_id,rank,score,explanation)
    VALUES(revised,u,changed,1,0.9,'Thay áo theo yêu cầu');
  BEGIN
    INSERT INTO outfit_items(account_id,outfit_id,slot,garment_id) VALUES (u,revised,'top',c),(u,revised,'bottom',a);
    UPDATE recommendations SET status='ready' WHERE recommendation_id=changed;
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Đổi nhiều hơn một món';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  INSERT INTO outfit_items(account_id,outfit_id,slot,garment_id) VALUES (u,revised,'top',c),(u,revised,'bottom',b);
  UPDATE recommendations SET status='ready' WHERE recommendation_id=changed;
  UPDATE garments SET name='Tên sau sửa' WHERE garment_id=a;
  IF (SELECT garment_snapshot->>'name' FROM outfit_items WHERE outfit_id=outfit AND slot='top') IS DISTINCT FROM 'Áo sơ mi'
    THEN RAISE EXCEPTION 'Mất dữ liệu lịch sử'; END IF;
  INSERT INTO blocked_choices(account_id,type_id) VALUES (u,typ);
  IF EXISTS(SELECT 1 FROM eligible_garments WHERE account_id=u) THEN RAISE EXCEPTION 'Chặn loại thất bại'; END IF;
  INSERT INTO recommendations(recommendation_id,account_id,occasion_id,request_key) VALUES(emptyrun,u,occ,gen_random_uuid());
  INSERT INTO context_snapshots(recommendation_id,context,candidate_data,wardrobe_version,policy_version)
    SELECT emptyrun,'{}','[]',version,'v1' FROM wardrobes WHERE account_id=u;
  BEGIN
    UPDATE recommendations SET status='empty' WHERE recommendation_id=emptyrun;
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Thiếu lý do rỗng';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE recommendations SET status='empty',empty_reason='NO_ELIGIBLE_ITEMS' WHERE recommendation_id=emptyrun;
  UPDATE occasions SET active=false WHERE occasion_id=occ;
  BEGIN
    INSERT INTO recommendations(account_id,occasion_id,request_key) VALUES(u,occ,gen_random_uuid());
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Dùng hoàn cảnh đã ngừng';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  UPDATE accounts SET status='locked' WHERE account_id=u;
  IF NOT EXISTS(SELECT 1 FROM auth_sessions WHERE session_id=sid AND revoked_at IS NOT NULL)
    THEN RAISE EXCEPTION 'Phiên cũ vẫn còn hiệu lực'; END IF;
  BEGIN
    INSERT INTO auth_sessions(account_id,expires_at) VALUES(u,now()+interval '1 day');
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Tài khoản đã khóa vẫn đăng nhập';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE accounts SET status='active' WHERE account_id=u;
  IF (SELECT count(*) FROM admin_audit_logs WHERE admin_id=admin AND entity_id=u)<>2
    THEN RAISE EXCEPTION 'Thiếu nhật ký quản trị'; END IF;
END $tests$;
SELECT 'PASS' AS result;
ROLLBACK;

