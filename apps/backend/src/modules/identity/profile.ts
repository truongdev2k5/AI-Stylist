import { z } from "zod";
import { fail, one, type Query, type Actor } from "../../shared/core.ts";
export async function profile(q: Query, id: string) {
  const details = one(
    await q(
      "SELECT display_name name,style_preferences styles FROM user_profiles WHERE account_id=$1",
      [id],
    ),
  );
  const consents = await q(
    'SELECT purpose,granted,notice_version version, floor(extract(epoch FROM recorded_at)*1000)::float8 AS "at" FROM consent_records WHERE account_id=$1 ORDER BY record_id DESC',
    [id],
  );
  const requests = await q(
    'SELECT request_type kind,floor(extract(epoch FROM requested_at)*1000)::float8 AS "at" FROM data_requests WHERE account_id=$1 ORDER BY requested_at DESC',
    [id],
  );
  return { details, consents, requests };
}
export async function updateProfile(q: Query, a: Actor, input: unknown) {
  const d = z
    .union([
      z.object({
        name: z.string().trim().min(1).max(80),
        styles: z.array(z.string().max(80)).max(20),
      }),
      z.object({
        purpose: z.enum(["images", "ranking"]),
        granted: z.boolean(),
      }),
      z.object({ kind: z.enum(["delete", "export"]) }),
    ])
    .parse(input);
  if ("name" in d)
    await q(
      "UPDATE user_profiles SET display_name=$2,style_preferences=$3::text::jsonb,updated_at=now() WHERE account_id=$1",
      [a.id, d.name, JSON.stringify(d.styles)],
    );
  else if ("purpose" in d)
    await q(
      "INSERT INTO consent_records(account_id,purpose,notice_version,granted) VALUES($1,$2,'integration-1',$3)",
      [a.id, d.purpose, d.granted],
    );
  else {
    const [session] = await q(
      `SELECT last_auth_at >= clock_timestamp() - interval '10 minutes' AS recent
       FROM auth_sessions WHERE account_id=$1 AND session_id=$2
       AND revoked_at IS NULL AND expires_at > clock_timestamp()`,
      [a.id, a.sid],
    );
    if (!session?.recent)
      fail(403, "Vui lòng đăng xuất và đăng nhập lại trước khi gửi yêu cầu dữ liệu.");
    await q(
      `INSERT INTO data_requests(account_id,session_id,request_type,scope,request_key) VALUES($1,$2,$3,'{"all":true}',gen_random_uuid())`,
      [a.id, a.sid, d.kind],
    );
  }
  return profile(q, a.id);
}
