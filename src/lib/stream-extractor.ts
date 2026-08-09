import { Buffer } from "node:buffer";
import { type ApiSource } from "@/sources/types";
import { isAllowedPublicUrl } from "@/lib/public-url";

export type ExtractedStream = {
  type: "hls" | "mp4";
  url: string;
  hash?: string;
  refererOrigin?: string;
};

const userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 HomeFlix";

export async function extractEmbedStream(rawUrl: string, source: ApiSource): Promise<ExtractedStream> {
  const embedUrl = parsePublicUrl(rawUrl);
  const embedRefererOrigin = source === "nguonc" ? "https://phim.nguonc.com" : embedUrl.origin;
  const wrapped = extractWrappedStream(embedUrl);
  if (wrapped) return { ...wrapped, refererOrigin: streamRefererOrigin(wrapped.url, embedRefererOrigin) };
  const direct = streamFromUrl(embedUrl.toString());
  if (direct) return { ...direct, refererOrigin: streamRefererOrigin(direct.url, embedRefererOrigin) };

  const response = await fetchWithRedirects(embedUrl, source);
  const effectiveUrl = response.url;
  const contentType = response.response.headers.get("content-type") || "";
  const body = await response.response.text();
  const startsWithPlaylist = /^\uFEFF?\s*#EXTM3U(?:\r?\n|$)/.test(body);
  if (/mpegurl|m3u8/i.test(contentType) || startsWithPlaylist) return { type: "hls", url: effectiveUrl, refererOrigin: streamRefererOrigin(effectiveUrl, embedRefererOrigin), ...(readHash(effectiveUrl) ? { hash: readHash(effectiveUrl) } : {}) };
  if (/video\/mp4/i.test(contentType)) return { type: "mp4", url: effectiveUrl, refererOrigin: streamRefererOrigin(effectiveUrl, embedRefererOrigin) };

  if (source === "nguonc") {
    const nguoncStream = extractNguoncStream(body, effectiveUrl);
    if (nguoncStream) return { ...nguoncStream, refererOrigin: streamRefererOrigin(nguoncStream.url, embedRefererOrigin) };
  }

  const genericStream = extractGenericStream(body, effectiveUrl);
  if (genericStream) return { ...genericStream, refererOrigin: streamRefererOrigin(genericStream.url, embedRefererOrigin) };
  throw new Error("Không tìm thấy direct HLS trong nguồn embed.");
}

function streamRefererOrigin(streamUrl: string, fallback: string): string {
  try { return new URL(streamUrl).origin; } catch { return fallback; }
}

function extractWrappedStream(url: URL): ExtractedStream | null {
  for (const key of ["url", "file", "src", "source", "m3u8", "link"]) {
    const value = url.searchParams.get(key)?.trim();
    if (!value || value === url.toString()) continue;
    const stream = streamFromUrl(value, url.toString());
    if (stream) return stream;
  }
  return null;
}

async function fetchWithRedirects(input: URL, source: ApiSource): Promise<{ response: Response; url: string }> {
  let current = new URL(input);
  let headers = sourceHeaders(current, source);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (!isAllowedPublicUrl(current)) throw new Error("Embed URL không được phép.");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    let response: Response;
    try {
      response = await fetch(current, { cache: "no-store", headers, redirect: "manual", signal: controller.signal });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") throw new Error("Nguồn embed phản hồi quá lâu.");
      if (current.protocol !== "https:" || !isKnownInsecureEmbedHost(current.hostname)) throw error;
      current = toHttpUrl(current);
      headers = sourceHeaders(current, source);
      continue;
    } finally {
      clearTimeout(timeout);
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Nguồn embed chuyển hướng không hợp lệ.");
      current = new URL(location, current);
      continue;
    }
    if (!response.ok) throw new Error(`Nguồn embed trả về HTTP ${response.status}.`);
    return { response, url: current.toString() };
  }
  throw new Error("Nguồn embed chuyển hướng quá nhiều lần.");
}

function isKnownInsecureEmbedHost(hostname: string): boolean {
  return /^vip\.opstream\d+\.com$/i.test(hostname)
    || hostname.toLowerCase() === "s3.phim1280.tv"
    || /^v\d+\.kkphimplayer\d+\.com$/i.test(hostname);
}

function toHttpUrl(value: URL): URL {
  const insecure = new URL(value.toString());
  insecure.protocol = "http:";
  return insecure;
}

function extractNguoncStream(html: string, baseUrl: string): ExtractedStream | null {
  const obfuscated = /data-obf\s*=\s*["']([^"']+)["']/i.exec(html)?.[1];
  if (!obfuscated) return null;
  const payload = decodeBase64Json(decodeHtml(obfuscated));
  if (!payload) return null;
  const token = typeof payload.sUb === "string" ? payload.sUb.trim() : "";
  if (!token) return null;
  const hash = typeof payload.hD === "string" && payload.hD.trim() ? payload.hD.trim() : readHash(baseUrl);
  const streamUrl = new URL(`/${token.replace(/^\/+/, "")}`, baseUrl);
  streamUrl.searchParams.set("d", "1");
  return { type: "hls", url: streamUrl.toString(), ...(hash ? { hash } : {}) };
}

function extractGenericStream(html: string, baseUrl: string): ExtractedStream | null {
  const normalized = decodeHtml(html).replace(/\\\//g, "/");
  const candidates: string[] = [];
  const keyedPattern = /(?:file|src|source|hls|m3u8|playlist|stream|url)\s*[:=]\s*["'`]([^"'`]+)["'`]/gi;
  for (const match of normalized.matchAll(keyedPattern)) candidates.push(match[1] || "");
  const quotedPattern = /["'`](https?:\/\/[^"'`\s<>]+|\/[^"'`\s<>]+)["'`]/gi;
  for (const match of normalized.matchAll(quotedPattern)) candidates.push(match[1] || "");

  for (const candidate of candidates) {
    const stream = streamFromUrl(candidate, baseUrl);
    if (stream && looksLikeStreamUrl(stream.url)) return stream;
  }
  return null;
}

function streamFromUrl(value: string, baseUrl?: string): ExtractedStream | null {
  let url: URL;
  try { url = new URL(decodeHtml(value).trim(), baseUrl); } catch { return null; }
  if (!isAllowedPublicUrl(url)) return null;
  const hash = readHash(url.toString());
  if (/\.m3u8$/i.test(url.pathname)) return { type: "hls", url: url.toString(), ...(hash ? { hash } : {}) };
  if (/\.mp4$/i.test(url.pathname)) return { type: "mp4", url: url.toString(), ...(hash ? { hash } : {}) };
  if (looksLikeStreamUrl(url.toString())) return { type: "hls", url: url.toString(), ...(hash ? { hash } : {}) };
  return null;
}

function looksLikeStreamUrl(value: string): boolean {
  let lower: string;
  try {
    const parsed = new URL(value);
    // Do not inspect query values here: a player wrapper can contain
    // "?url=https://.../index.m3u8" while serving HTML itself.
    lower = parsed.pathname.toLowerCase();
  } catch {
    lower = value.toLowerCase();
  }
  return lower.includes("/m3u8")
    || lower.includes("playlist")
    || lower.includes("master")
    || lower.includes("chunklist")
    || lower.includes("stream")
    || lower.includes("index")
    || /\.txt(?:$|[?#])/.test(lower);
}

function parsePublicUrl(value: string): URL {
  let url: URL;
  try { url = new URL(value.trim()); } catch { throw new Error("Embed URL không hợp lệ."); }
  if (!isAllowedPublicUrl(url)) throw new Error("Embed URL không được phép.");
  return url;
}

function sourceHeaders(embedUrl: URL, source: ApiSource): Record<string, string> {
  const sourceOrigin = source === "nguonc" ? "https://phim.nguonc.com" : embedUrl.origin;
  return {
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    Referer: `${sourceOrigin}/`,
    Origin: sourceOrigin,
    "User-Agent": userAgent,
  };
}

function decodeBase64Json(value: string): Record<string, unknown> | null {
  try {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
    const parsed = JSON.parse(Buffer.from(normalized, "base64").toString("utf8")) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

function readHash(value: string): string {
  try { return new URL(value).searchParams.get("hash")?.trim() || ""; } catch { return ""; }
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x2F;|&#47;/gi, "/")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}
