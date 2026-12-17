import { uuid } from "../../shared/core.ts";
import type { StoragePort } from "./private.ts";
export function r2(
  account: string,
  bucket: string,
  token: string,
  transport = fetch,
): StoragePort {
  if (
    !/^[a-f0-9]{32}$/i.test(account) ||
    !/^[-a-z0-9]{3,63}$/.test(bucket) ||
    !token
  )
    throw Error("Thiếu cấu hình R2");
  const root =
    "https://api.cloudflare.com/client/v4/accounts/" +
    account +
    "/r2/buckets/" +
    bucket +
    "/objects/";
  async function request(method: string, key: string, bytes?: Buffer) {
    const r = await transport(root + uuid.parse(key) + ".webp", {
      method,
      headers: {
        Authorization: "Bearer " + token,
        ...(bytes ? { "Content-Type": "image/webp" } : {}),
      },
      body: bytes ? new Uint8Array(bytes) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw Error("R2 unavailable");
    return r;
  }
  return {
    async put(k, data) {
      await request("PUT", k, data);
    },
    async get(k) {
      return Buffer.from(await (await request("GET", k)).arrayBuffer());
    },
    async remove(k) {
      await request("DELETE", k);
    },
  };
}
