-- Giữ thứ tự tủ đồ ổn định khi cập nhật trang phục.
BEGIN;
DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'ai_stylist' AND table_name = 'garments'
      AND column_name = 'created_at'
  ) THEN
    ALTER TABLE ai_stylist.garments ADD COLUMN created_at timestamptz;
    -- Giữ thứ tự đang hiển thị và không tăng version khi điền dữ liệu cũ.
    ALTER TABLE ai_stylist.garments DISABLE TRIGGER validate_garment;
    ALTER TABLE ai_stylist.garments DISABLE TRIGGER increment_version;
    UPDATE ai_stylist.garments SET created_at = updated_at;
    ALTER TABLE ai_stylist.garments ENABLE TRIGGER validate_garment;
    ALTER TABLE ai_stylist.garments ENABLE TRIGGER increment_version;
    ALTER TABLE ai_stylist.garments
      ALTER COLUMN created_at SET DEFAULT clock_timestamp(),
      ALTER COLUMN created_at SET NOT NULL;
    COMMENT ON COLUMN ai_stylist.garments.created_at IS
      'Thời điểm thêm món; với dữ liệu cũ lấy thời điểm cập nhật lúc chuyển đổi.';
  END IF;
END;
$migration$;
COMMIT;
