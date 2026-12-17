import { getTvSupabaseBrowserClient } from "@/lib/supabase/browser";

export const TV_ACTIVATION_CODE_STORAGE_KEY = "homeflix:tv-activation-code";

export interface TvSession {
  code: string;
  webUrl: string;
  expiresAt: number;
}

export type TvPollResult = {
  status: "pending" | "authenticated" | "expired" | "invalid";
  accessToken?: string;
  refreshToken?: string;
};

export async function createTvSession(): Promise<TvSession> {
  const client = getRequiredClient();
  const response = await client.functions.invoke("create-tv-session", { method: "POST" });
  if (response.error) throw new Error("Không thể tạo phiên đăng nhập TV.");
  const data = asRecord(response.data);
  const code = typeof data.code === "string" ? data.code.toUpperCase() : "";
  if (!code) throw new Error("Máy chủ không trả về mã TV.");
  return { code, webUrl: `${window.location.origin}/tv-auth?code=${encodeURIComponent(code)}`, expiresAt: Date.now() + 5 * 60 * 1000 };
}

export async function pollTvSession(code: string): Promise<TvPollResult> {
  const client = getRequiredClient();
  const normalizedCode = normalizeTvCode(code);
  if (normalizedCode.length !== 6) return { status: "invalid" };

  const { data, error } = await client
    .from("tv_auth_sessions")
    .select("status, access_token, refresh_token, expires_at")
    .eq("code", normalizedCode)
    .maybeSingle();
  if (error) throw new Error("Không thể kiểm tra phiên TV.");
  if (!data) return { status: "invalid" };

  const row = asRecord(data);
  const expiresAt = typeof row.expires_at === "string" ? Date.parse(row.expires_at) : Number.NaN;
  if (Number.isFinite(expiresAt) && Date.now() >= expiresAt) return { status: "expired" };

  const status = typeof row.status === "string" && row.status.toLowerCase() === "authenticated" ? "authenticated" : typeof row.status === "string" && row.status.toLowerCase() === "expired" ? "expired" : "pending";
  if (status === "expired") return { status };
  if (status === "pending") return { status };

  const accessToken = typeof row.access_token === "string" ? row.access_token : "";
  const refreshToken = typeof row.refresh_token === "string" ? row.refresh_token : "";
  if (!accessToken || !refreshToken) throw new Error("Phiên TV không có token hợp lệ.");
  return {
    status,
    accessToken,
    refreshToken,
  };
}

export async function finishTvSession(code: string) {
  const client = getRequiredClient();
  const normalizedCode = normalizeTvCode(code);
  if (normalizedCode.length !== 6) throw new Error("Mã TV phải gồm 6 ký tự.");
  const verification = await pollTvSession(normalizedCode);
  if (verification.status === "invalid") throw new Error("Mã TV không đúng.");
  if (verification.status === "expired") throw new Error("Mã TV đã hết hạn.");
  if (verification.status === "authenticated") throw new Error("Mã TV đã được sử dụng.");
  const { data: { session } } = await client.auth.getSession();
  if (!session?.access_token || !session.refresh_token) throw new Error("Bạn cần đăng nhập trước.");
  const response = await client.functions.invoke("confirm-tv-session", {
    body: { code: normalizedCode, access_token: session.access_token, refresh_token: session.refresh_token },
  });
  if (response.error) throw new Error("Mã TV không hợp lệ hoặc đã hết hạn.");
}

export function saveTvActivationCode(code: string) {
  if (typeof window === "undefined") return;
  const normalizedCode = normalizeTvCode(code);
  try {
    if (normalizedCode.length === 6) {
      window.sessionStorage.setItem(TV_ACTIVATION_CODE_STORAGE_KEY, normalizedCode);
    } else {
      window.sessionStorage.removeItem(TV_ACTIVATION_CODE_STORAGE_KEY);
    }
  } catch {
    // Session storage can be unavailable in privacy-restricted browser contexts.
  }
}

export function readTvActivationCode() {
  if (typeof window === "undefined") return "";
  try {
    return normalizeTvCode(window.sessionStorage.getItem(TV_ACTIVATION_CODE_STORAGE_KEY) || "");
  } catch {
    return "";
  }
}

export function clearTvActivationCode() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(TV_ACTIVATION_CODE_STORAGE_KEY);
  } catch {
    // Session storage can be unavailable in privacy-restricted browser contexts.
  }
}

export async function applyTvSession(result: TvPollResult) {
  const client = getRequiredClient();
  if (result.status !== "authenticated" || !result.accessToken || !result.refreshToken) throw new Error("Phiên TV chưa sẵn sàng.");
  const { error } = await client.auth.setSession({ access_token: result.accessToken, refresh_token: result.refreshToken });
  if (error) throw new Error("Không thể đăng nhập TV bằng phiên này.");
}

export async function signOutTvUser() {
  const client = getTvSupabaseBrowserClient();
  if (!client) return;
  await client.auth.signOut();
}

function getRequiredClient() {
  const client = getTvSupabaseBrowserClient();
  if (!client) throw new Error("Supabase chưa được cấu hình cho web.");
  return client;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

export function normalizeTvCode(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/gu, "").slice(0, 6);
}
