import { z } from "zod";
import { one, uuid, type Query } from "../../shared/core.ts";
export async function auditLog(q: Query, page: number, action?: string, entity?: string) {
  const filters: string[] = [];
  const params: unknown[] = [];
  if (action) {
    params.push(action);
    filters.push(`l.action=$${params.length}::text`);
  }
  if (entity) {
    params.push(entity);
    filters.push(`l.entity_type=$${params.length}::text`);
  }
  params.push(page * 50);
  const rows = await q(
    `SELECT l.log_id::text id,l.action,l.entity_type "entityType",l.entity_id "entityId",
       l.occurred_at "occurredAt",coalesce(p.display_name,a.login_name) "adminName",
       coalesce(target.login_name,gt.name,o.name) "entityName"
     FROM admin_audit_logs l JOIN accounts a ON a.account_id=l.admin_id
     LEFT JOIN user_profiles p ON p.account_id=a.account_id
     LEFT JOIN accounts target ON l.entity_type='accounts' AND target.account_id=l.entity_id
     LEFT JOIN garment_types gt ON l.entity_type='garment_types' AND gt.type_id=l.entity_id
     LEFT JOIN occasions o ON l.entity_type='occasions' AND o.occasion_id=l.entity_id
     ${filters.length ? "WHERE " + filters.join(" AND ") : ""}
     ORDER BY l.occurred_at DESC,l.log_id DESC LIMIT 51 OFFSET $${params.length}::integer`,
    params,
  );
  return { entries: rows.slice(0, 50), hasMore: rows.length > 50 };
}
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
