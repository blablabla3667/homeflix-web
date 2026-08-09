import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { issuePlaybackToken, type PlaybackHeaders } from "@/lib/playback-token";
import { isAllowedPublicUrl } from "@/lib/public-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const body = await request.json() as { url?: unknown; type?: unknown; headers?: unknown };
    const target = new URL(typeof body.url === "string" ? body.url.trim() : "");
    if (!isAllowedPublicUrl(target)) return streamError("IPTV_STREAM_FAILED", "URL kênh IPTV không được phép.", 400, requestId);
    const type = body.type === "mp4" || /\.mp4(?:$|[?#])/iu.test(target.toString()) ? "mp4" : "hls";
    const headers = normalizeHeaders(body.headers);
    const refererOrigin = safeOrigin(headers.Referer || headers.Origin, target);
    const issued = issuePlaybackToken({ source: "iptv", type, url: target.toString(), refererOrigin, headers });
    return NextResponse.json({ type, token: issued.token, host: issued.host, expiresAt: issued.expiresAt, requestId }, { headers: responseHeaders(requestId) });
  } catch (error) {
    return streamError("IPTV_STREAM_FAILED", error instanceof Error ? error.message : "Không thể chuẩn bị kênh IPTV.", 400, requestId);
  }
}

function normalizeHeaders(value: unknown): PlaybackHeaders {
  if (!value || typeof value !== "object") return {};
  const input = value as Record<string, unknown>;
  const headers: PlaybackHeaders = {};
  const userAgent = typeof input["User-Agent"] === "string" ? input["User-Agent"].trim().slice(0, 512) : "";
  const referer = typeof input.Referer === "string" ? input.Referer.trim().slice(0, 512) : "";
  const origin = typeof input.Origin === "string" ? input.Origin.trim().slice(0, 512) : "";
  if (userAgent) headers["User-Agent"] = userAgent;
  if (referer) headers.Referer = referer;
  if (origin) headers.Origin = origin;
  return headers;
}

function safeOrigin(value: string | undefined, target: URL) {
  if (!value) return target.origin;
  try {
    const origin = new URL(value);
    return isAllowedPublicUrl(origin) ? origin.origin : target.origin;
  } catch {
    return target.origin;
  }
}

function responseHeaders(requestId: string) {
  return { "Cache-Control": "no-store, max-age=0", "X-HomeFlix-Request-Id": requestId };
}

function streamError(code: string, error: string, status: number, requestId: string) {
  return NextResponse.json({ error, code, requestId }, { status, headers: responseHeaders(requestId) });
}
