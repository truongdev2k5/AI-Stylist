import { adminDemo, isLocked, memberPrefix } from "../../../shared/access";
import type { Session } from "../../../shared/session";
type Credential = { salt: string; hash: string };
type Member = Session & { password: Credential };

const memberKey = (email: string) => memberPrefix + email.trim().toLowerCase();
const read = (email: string): Member | null =>
  JSON.parse(localStorage.getItem(memberKey(email)) ?? "null");

async function derive(
  value: string,
  salt: string = crypto.randomUUID(),
): Promise<Credential> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(value),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: encoder.encode(salt),
      iterations: 600000,
    },
    key,
    256,
  );
  return { salt, hash: btoa(String.fromCharCode(...new Uint8Array(bits))) };
}
async function matches(value: string, credential: Credential) {
  return (await derive(value, credential.salt)).hash === credential.hash;
}
export class AuthError extends Error {}
export async function register(email: string, name: string, password: string) {
  if (!name.trim()) throw new AuthError("Nhập tên hiển thị của bạn.");

  const member: Member = {
    id: crypto.randomUUID(),
    name: name.trim(),
    password: await derive(password),
  };
  if (email.trim().toLowerCase() === adminDemo.email || read(email))
    throw new AuthError("Email đã được đăng ký trên trình duyệt này.");
  localStorage.setItem(memberKey(email), JSON.stringify(member));
}
export async function login(email: string, password: string): Promise<Session> {
  if (
    email.trim().toLowerCase() === adminDemo.email &&
    password === adminDemo.password
  )
    return { id: adminDemo.id, name: "Quản trị viên" };
  const member = read(email);
  if (!member || !(await matches(password, member.password)))
    throw new AuthError("Email hoặc mật khẩu chưa đúng.");
  if (isLocked(member.id))
    throw new AuthError(
      "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.",
    );
  return { id: member.id, name: member.name };
}

// Frontend demo only. Replace this in-memory challenge with server requests.
type Challenge = {
  code: string;
  sent: number;
  attempts: number;
  verified: boolean;
  hash: string;
};
const pending = new Map<string, Challenge>();
export function requestOtp(email: string) {
  const member = read(email);
  if (!member) throw new AuthError("Email chưa đăng ký trên trình duyệt này.");
  const key = memberKey(email);
  const existing = pending.get(key);
  if (existing && Date.now() - existing.sent < 60000) return existing;
  const code = String(
    crypto.getRandomValues(new Uint32Array(1))[0] % 1000000,
  ).padStart(6, "0");
  const challenge = {
    code,
    sent: Date.now(),
    attempts: 0,
    verified: false,
    hash: member.password.hash,
  };
  pending.set(key, challenge);
  return challenge;
}
function current(email: string) {
  const challenge = pending.get(memberKey(email));
  if (!challenge || Date.now() - challenge.sent >= 300000)
    throw new AuthError("Mã đã hết hạn. Hãy yêu cầu mã mới.");
  return challenge;
}
export function verifyOtp(email: string, code: string) {
  const challenge = current(email);
  if (challenge.verified) throw new AuthError("Mã đã được sử dụng.");
  if (challenge.attempts >= 5)
    throw new AuthError("Đã hết lượt thử. Hãy gửi lại mã.");
  if (code !== challenge.code) {
    challenge.attempts++;
    throw new AuthError(
      "Mã chưa đúng. Còn " + (5 - challenge.attempts) + " lượt thử.",
    );
  }
  challenge.verified = true;
}
export async function resetPassword(email: string, password: string) {
  const member = read(email);
  const challenge = current(email);
  if (!member || !challenge.verified || password.length < 8)
    throw new AuthError("Kiểm tra lại thông tin đặt mật khẩu.");
  const updated = {
    id: member.id,
    name: member.name,
    password: await derive(password),
  };
  if (
    current(email) !== challenge ||
    read(email)?.password.hash !== challenge.hash
  )
    throw new AuthError("Yêu cầu đã thay đổi. Hãy thử lại.");
  localStorage.setItem(memberKey(email), JSON.stringify(updated));
  pending.delete(memberKey(email));
}
