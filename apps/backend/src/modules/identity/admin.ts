import { z } from "zod";
import { one, uuid, type Query } from "../../shared/core.ts";
export async function users(q: Query) {
  return q(`SELECT a.account_id id,a.login_name email,coalesce(p.display_name,a.login_name) name,a.status='locked' locked,false sample,
 coalesce((SELECT jsonb_agg(jsonb_build_object('at',floor(extract(epoch from l.occurred_at)*1000),'by',ad.login_name,'locked',l.action='lock') ORDER BY l.log_id)
 FROM admin_audit_logs l JOIN accounts ad ON l.admin_id=ad.account_id WHERE l.entity_type='accounts' AND l.entity_id=a.account_id),'[]'::jsonb) history
 FROM accounts a LEFT JOIN user_profiles p USING(account_id) WHERE role='user' ORDER BY name`);
}
export async function status(q: Query, input: unknown) {
  const t = z
    .object({
      id: uuid,
      locked: z.boolean(),
      revision: z.number().int().nonnegative(),
    })
    .parse(input);
  return one(
    await q(
      `UPDATE accounts SET status=$2 WHERE account_id=$1 AND role='user' AND status<>$2
 AND (SELECT count(*) FROM admin_audit_logs WHERE entity_type='accounts' AND entity_id=$1)=$3 RETURNING account_id id`,
      [t.id, t.locked ? "locked" : "active", t.revision],
    ),
  );
}
