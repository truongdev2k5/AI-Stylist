import test from "node:test";
import assert from "node:assert/strict";
import { supabase } from "../src/infrastructure/auth/supabase.ts";

test("login explains unconfirmed email without revealing invalid credentials", async () => {
  for (const [code, message] of [
    ["email_not_confirmed", /Email chưa được xác nhận/],
    ["invalid_credentials", /Không thể xác thực/],
  ]) {
    const auth = supabase("https://example.supabase.co", "test-key", async () =>
      Response.json({ code }, { status: 400 }));
    await assert.rejects(auth.login("test@example.com", "password-test"), message);
  }
});
