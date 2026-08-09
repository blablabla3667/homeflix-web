export class SourceApiError extends Error {
  constructor(
    message: string,
    public readonly details: {
      source: string;
      url: string;
      status?: number;
    },
  ) {
    super(message);
    this.name = "SourceApiError";
  }
}

const defaultHeaders = {
  Accept: "application/json, text/plain, */*",
  "User-Agent": "HomeFlix Web/0.1",
};

async function fetchSource(input: string | URL, init: RequestInit = {}, source: string, asText = false) {
  const url = input.toString();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  const customNext = (init as RequestInit & { next?: { revalidate?: number } }).next;

  try {
    const response = await fetch(url, {
      ...init,
      headers: { ...defaultHeaders, ...init.headers },
      signal: controller.signal,
      ...(customNext ? { next: customNext } : init.cache === "no-store" ? { next: { revalidate: 0 } } : { next: { revalidate: 900 } }),
    });
    const body = await response.text();
    if (!response.ok) {
      throw new SourceApiError(`Source request failed with ${response.status}`, {
        source,
        url,
        status: response.status,
      });
    }
    return asText ? body : JSON.parse(body) as unknown;
  } catch (error) {
    if (error instanceof SourceApiError) throw error;
    const message = error instanceof Error && error.name === "AbortError"
      ? "Source request timed out"
      : error instanceof Error
        ? error.message
        : "Unknown source request error";
    throw new SourceApiError(message, { source, url });
  } finally {
    clearTimeout(timeout);
  }
}

export function fetchSourceJson<T>(input: string | URL, init: RequestInit = {}, source: string) {
  return fetchSource(input, init, source).then((value) => value as T);
}

export function fetchSourceText(input: string | URL, init: RequestInit = {}, source: string) {
  return fetchSource(input, init, source, true).then((value) => value as string);
}

export function readRecord(value: unknown, source: string): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  throw new SourceApiError(`${source} response is not a JSON object`, { source, url: "" });
}

export function readArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function asString(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

export function asNumber(value: unknown): number | undefined {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : undefined;
}

export function cleanParams(params: Record<string, string | number | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(params)
      .filter(([, value]) => value !== undefined && String(value).trim() !== "")
      .map(([key, value]) => [key, String(value)]),
  ) as Record<string, string>;
}

export function resolveImage(value: unknown, domain?: string): string {
  const path = asString(value);
  if (!path) return "";
  try {
    const url = new URL(path);
    if (url.protocol === "http:" || url.protocol === "https:") return path;
  } catch {
    // Relative image paths are resolved against the source CDN below.
  }
  const base = (domain || "").replace(/\/+$/, "");
  return base ? `${base}/${path.replace(/^\/+/, "")}` : path;
}

export function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item && typeof item === "object" && !Array.isArray(item)) {
          const record = item as Record<string, unknown>;
          return asString(record.name || record.title || record.slug);
        }
        return asString(item);
      })
      .filter(Boolean);
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return [asString(record.name || record.title || record.slug)].filter(Boolean);
  }
  const single = asString(value);
  return single ? [single] : [];
}
