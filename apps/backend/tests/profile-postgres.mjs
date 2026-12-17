import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { connect } from "../src/infrastructure/database/postgres.ts";
import { actor } from "../src/modules/identity/auth.ts";
import { updateProfile } from "../src/modules/identity/profile.ts";

const { db, close } = connect(process.env.DATABASE_URL);
const rollback = new Error("rollback test transaction");
try {
  await db.tx(async (q) => {
    const [account] = await q(
      "INSERT INTO accounts(auth_issuer,auth_subject,login_name) VALUES($1,$2,$3) RETURNING account_id",
      ["local-profile-test", randomUUID(), "profile-test"],
    );
    await q("INSERT INTO user_profiles(account_id,display_name) VALUES($1,$2)", [account.account_id, "Test"]);
    const [session] = await q(
      "INSERT INTO auth_sessions(account_id,expires_at) VALUES($1,now()+interval '1 hour') RETURNING session_id",
      [account.account_id],
    );
    const user = await actor(q, session.session_id);
    const result = await updateProfile(q, user, { name: "Updated test", styles: ["minimal"] });
    assert.equal(result.details.name, "Updated test");
    assert.deepEqual(result.details.styles, ["minimal"]);
    throw rollback;
  });
} catch (error) {
  if (error !== rollback) throw error;
  console.log("PASS PostgreSQL profile save; transaction rolled back.");
} finally {
  await close();
}
