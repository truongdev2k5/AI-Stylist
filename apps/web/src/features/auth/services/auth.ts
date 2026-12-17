import { api, online } from "../../../shared/api";
import type { Session } from "../../../shared/session";
import * as demo from "./demoAuth";
export const AuthError = demo.AuthError;
export const login = (email: string, password: string) =>
  online
    ? api<Session>("auth/login", { email, password })
    : demo.login(email, password);
export const register = (email: string, name: string, password: string) =>
  online
    ? api("auth/register", { email, name, password })
    : demo.register(email, name, password);
export async function requestOtp(email: string) {
  if (!online) return demo.requestOtp(email);
  await api("auth/recover", { email });
  return { verified: false, sent: Date.now(), code: undefined };
}
export const verifyOtp = (email: string, code: string) =>
  online ? api("auth/verify", { email, code }) : demo.verifyOtp(email, code);
export const resetPassword = (email: string, password: string) =>
  online
    ? api("auth/reset", { email, password })
    : demo.resetPassword(email, password);
