import { getAdminSupabaseBrowserClient } from "@/lib/supabase/browser";
import { getSupabaseConfig } from "@/lib/supabase/config";

export type AdminSection = "users" | "history" | "favorites" | "errors";
export type AdminTier = "free" | "premium" | "vip";

export interface AdminUser {
  id: string;
  email: string;
  display_name: string;
  tier: string;
  created_at: string | null;
  last_sign_in_at: string | null;
  provider?: string;
}

export interface AdminPage<T> {
  rows: T[];
  page: number;
  per_page: number;
  total: number;
}

export interface AdminUsersPage {
  users: AdminUser[];
  page: number;
  per_page: number;
  total: number;
}

export interface HistoryIdentity {
  user_id: string;
  api_source: string;
  slug: string;
  episode_name: string;
}

export class AdminFunctionError extends Error {
  constructor(message: string, public readonly status = 500) {
    super(message);
    this.name = "AdminFunctionError";
  }
}

export async function listAdminUsers({ page = 1, search = "" }: { page?: number; search?: string } = {}) {
  const params = new URLSearchParams({ page: String(page), per_page: "50" });
  if (search.trim()) params.set("search", search.trim());
  return callAdminFunction<AdminUsersPage>("admin-users", `?${params.toString()}`);
}

export async function updateAdminUserTier(userId: string, tier: AdminTier) {
  return callAdminFunction<{ user: AdminUser }>("admin-users", "", {
    method: "POST",
    body: JSON.stringify({ user_id: userId, tier }),
  });
}

export async function listAdminRecords(section: Exclude<AdminSection, "users">, options: { page?: number; search?: string; userId?: string; source?: string; level?: string } = {}) {
  const params = new URLSearchParams({ resource: section, page: String(options.page || 1), per_page: "50" });
  if (options.search?.trim()) params.set("search", options.search.trim());
  if (options.userId?.trim()) params.set("user_id", options.userId.trim());
  if (section === "errors") {
    if (options.source?.trim()) params.set("source", options.source.trim());
    if (options.level?.trim()) params.set("level", options.level.trim());
  } else if (options.source?.trim()) {
    params.set("api_source", options.source.trim());
  }
  return callAdminFunction<AdminPage<Record<string, unknown>>>("admin-data", `?${params.toString()}`);
}

export async function updateAdminHistory(identity: HistoryIdentity, changes: Record<string, unknown>) {
  return callAdminFunction<{ row: Record<string, unknown> }>("admin-data", "?resource=history", {
    method: "PATCH",
    body: JSON.stringify({ identity, changes }),
  });
}

export async function deleteAdminHistory(identity: HistoryIdentity) {
  return callAdminFunction<{ deleted: number }>("admin-data", "?resource=history", {
    method: "DELETE",
    body: JSON.stringify({ identity }),
  });
}

async function callAdminFunction<T>(functionName: string, path: string, options: RequestInit = {}): Promise<T> {
  const config = getSupabaseConfig();
  const client = getAdminSupabaseBrowserClient();
  if (!config || !client) throw new AdminFunctionError("Supabase chưa được cấu hình cho web.",  configurationErrorStatus);

  const { data, error } = await client.auth.getSession();
  if (error || !data.session?.access_token) throw new AdminFunctionError("Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.", 401);

  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  headers.set("Authorization", `Bearer ${data.session.access_token}`);
  const response = await fetch(`${config.url.replace(/\/+$/, "")}/functions/v1/${functionName}${path}`, { ...options, headers });
  const payload = await readPayload(response);
  if (!response.ok) throw new AdminFunctionError(String(payload.error || payload.message || `Admin request lỗi HTTP ${response.status}`), response.status);
  return payload as T;
}

async function readPayload(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  if (!text) return {};
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
  } catch {
    return { error: text };
  }
}

const configurationErrorStatus = 503;
