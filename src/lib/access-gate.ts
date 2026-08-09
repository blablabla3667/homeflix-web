const accessCookieName = "homeflix-access";
const accessTokenPrefix = "homeflix-access-v1:";

export { accessCookieName };

export function getAccessCode(): string {
  return process.env.HOMEFLIX_ACCESS_CODE?.trim() || "";
}

export function isAccessGateConfigured(): boolean {
  return Boolean(getAccessCode());
}

export async function createAccessCookieValue(code = getAccessCode()): Promise<string> {
  if (!code) return "";
  const payload = new TextEncoder().encode(`${accessTokenPrefix}${code}`);
  const digest = await crypto.subtle.digest("SHA-256", payload);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function isValidAccessCookie(value: string | undefined): Promise<boolean> {
  if (!value || !isAccessGateConfigured()) return false;
  return value === await createAccessCookieValue();
}
