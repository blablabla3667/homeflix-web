import { createDecipheriv, createHmac, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { issuePlaybackToken, verifyPlaybackToken } from "@/lib/playback-token";
import { isAllowedPublicUrl } from "@/lib/public-url";

export async function GET(request: NextRequest) {
  const requestId = randomUUID();
  const token = request.nextUrl.searchParams.get("token")?.trim() || "";
  if (!token) return proxyError("STREAM_MANIFEST_FAILED", "Thiếu playback token.", 400, requestId);
  const payload = verifyPlaybackToken(token);
  if (!payload) return proxyError("STREAM_MANIFEST_FAILED", "Playback token không hợp lệ hoặc đã hết hạn.", 401, requestId);

  let target: URL;
  try {
    target = new URL(payload.url);
  } catch {
    return proxyError("STREAM_MANIFEST_FAILED", "Playback URL không hợp lệ.", 400, requestId);
  }
  if (!isAllowedStreamUrl(target)) return proxyError("STREAM_MANIFEST_FAILED", "Host playback không được phép.", 400, requestId);
  const refererOrigin = parseRefererOrigin(payload.refererOrigin || "", target);

  try {
    const fetched = await fetchStreamTarget(target, refererOrigin, request.headers.get("range") || "", payload.headers, payload.source);
    const upstream = fetched.response;
    const effectiveTarget = fetched.url;
    if (!upstream.ok) return proxyError("STREAM_MANIFEST_FAILED", `Upstream media trả về HTTP ${upstream.status}.`, upstream.status, requestId);

    if (payload.type === "mp4") {
      return new NextResponse(upstream.body, { status: upstream.status, headers: mediaHeaders(upstream.headers.get("content-type") || "video/mp4", upstream.headers, requestId) });
    }

    const contentType = upstream.headers.get("content-type") || "";
    const isPlaylistHint = effectiveTarget.pathname.toLowerCase().endsWith(".m3u8") || /mpegurl|m3u8/i.test(contentType);
    const inspected = isPlaylistHint ? { playlist: await upstream.text() } : await inspectUnknownBody(upstream.body);
    if (!inspected.playlist) {
      if (inspected.looksLikeHtml || /text\/html|application\/json/i.test(contentType)) {
        return proxyError("STREAM_MANIFEST_FAILED", "Upstream không trả về playlist HLS; nhận được HTML/JSON từ player wrapper.", 502, requestId);
      }
      return new NextResponse(inspected.body, { status: upstream.status, headers: mediaHeaders(contentType || "application/octet-stream", upstream.headers, requestId) });
    }

    const playlist = inspected.playlist;
    if (!playlist.includes("#EXTM3U")) return new NextResponse(playlist, { status: 502, headers: mediaHeaders("text/plain; charset=utf-8", undefined, requestId) });
    const decrypted = decryptEncryptedPlaylist(playlist, payload.hash || "");
    if (!decrypted) return proxyError("STREAM_MANIFEST_FAILED", "Không thể giải mã playlist HLS của nguồn embed.", 502, requestId);
    const rewritten = rewritePlaylist(decrypted, effectiveTarget, payload.hash || "", refererOrigin, payload.source, payload.headers);
    return new NextResponse(rewritten, { headers: mediaHeaders("application/vnd.apple.mpegurl", undefined, requestId) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Không thể tải HLS.";
    return proxyError("STREAM_SEGMENT_FAILED", message, 502, requestId);
  }
}

async function fetchStreamTarget(target: URL, refererOrigin: string, range: string, customHeaders?: { "User-Agent"?: string; Referer?: string; Origin?: string }, source?: "nguonc" | "ophim" | "kkphim" | "iptv"): Promise<{ response: Response; url: URL }> {
  const headers: Record<string, string> = {
    Accept: "*/*",
    Origin: customHeaders?.Origin || refererOrigin,
    Referer: customHeaders?.Referer || `${refererOrigin}/`,
    "User-Agent": customHeaders?.["User-Agent"] || "Mozilla/5.0 HomeFlix Web Player",
  };
  if (range) headers.Range = range;
  try {
    const fetched = await fetchWithRedirects(target, headers);
    if (fetched.response.status === 403 && shouldRetryWithTargetOrigin(source, target, refererOrigin)) {
      return fetchWithRedirects(target, {
        ...headers,
        Origin: target.origin,
        Referer: `${target.origin}/`,
      });
    }
    return fetched;
  } catch (error) {
    if (target.protocol !== "https:" || !isKnownInsecureStreamHost(target.hostname)) throw error;
    const insecureTarget = new URL(target.toString());
    insecureTarget.protocol = "http:";
    return fetchWithRedirects(insecureTarget, {
      ...headers,
      Origin: insecureTarget.origin,
      Referer: `${insecureTarget.origin}/`,
    });
  }
}

function shouldRetryWithTargetOrigin(source: "nguonc" | "ophim" | "kkphim" | "iptv" | undefined, target: URL, refererOrigin: string): boolean {
  if (refererOrigin === target.origin) return false;
  return source === "nguonc" || isStreamcHost(target.hostname);
}

async function fetchWithRedirects(initialTarget: URL, headers: Record<string, string>): Promise<{ response: Response; url: URL }> {
  let current = new URL(initialTarget.toString());
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (!isAllowedStreamUrl(current)) throw new Error("Redirect playback host không được phép.");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    let response: Response;
    try {
      response = await fetch(current, { cache: "no-store", headers, redirect: "manual", signal: controller.signal });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new Error("Upstream media phản hồi quá lâu.");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Redirect playback thiếu location.");
      current = new URL(location, current);
      continue;
    }
    return { response, url: current };
  }
  throw new Error("Playback redirect quá nhiều lần.");
}

function isKnownInsecureStreamHost(hostname: string): boolean {
  return /^vip\.opstream\d+\.com$/i.test(hostname)
    || hostname.toLowerCase() === "s3.phim1280.tv"
    || /^v\d+\.kkphimplayer\d+\.com$/i.test(hostname);
}

function isStreamcHost(hostname: string): boolean {
  return hostname.toLowerCase() === "streamc.xyz" || /^embed\d+\.streamc\.xyz$/i.test(hostname);
}

function rewritePlaylist(playlist: string, baseUrl: URL, hash: string, refererOrigin: string, source: "nguonc" | "ophim" | "kkphim" | "iptv", headers?: { "User-Agent"?: string; Referer?: string; Origin?: string }) {
  return playlist.split("\n").map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return line;
    if (!trimmed.startsWith("#")) return proxyUrl(resolveUrl(trimmed, baseUrl), hash, refererOrigin, source, headers);
    return line.replace(/URI=(['"])([^'"]+)\1/gi, (_match, quote: string, value: string) => `URI=${quote}${proxyUrl(resolveUrl(value, baseUrl), hash, refererOrigin, source, headers)}${quote}`);
  }).join("\n");
}

function proxyUrl(target: URL, hash: string, refererOrigin: string, source: "nguonc" | "ophim" | "kkphim" | "iptv", headers?: { "User-Agent"?: string; Referer?: string; Origin?: string }) {
  const issued = issuePlaybackToken({ source, type: "hls", url: target.toString(), hash, refererOrigin, headers });
  return `/api/proxy/hls?token=${encodeURIComponent(issued.token)}`;
}

function resolveUrl(value: string, baseUrl: URL) {
  try { return new URL(value, baseUrl); } catch { return baseUrl; }
}

function isAllowedStreamUrl(url: URL) {
  return isAllowedPublicUrl(url);
}

function parseRefererOrigin(value: string, target: URL): string {
  if (!value) return target.origin;
  try {
    const origin = new URL(value);
    if (!isAllowedPublicUrl(origin)) throw new Error("Invalid referrer host");
    return origin.origin;
  } catch {
    return target.origin;
  }
}

function mediaHeaders(contentType: string, upstreamHeaders: Headers | undefined, requestId: string) {
  const headers = new Headers({
    "Content-Type": contentType,
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "no-store, max-age=0",
    "X-HomeFlix-Request-Id": requestId,
  });
  for (const key of ["content-length", "content-range", "accept-ranges", "last-modified", "etag"]) {
    const value = upstreamHeaders?.get(key);
    if (value) headers.set(key, value);
  }
  return headers;
}

function proxyError(code: string, error: string, status: number, requestId: string) {
  return NextResponse.json({ error, code, requestId }, { status, headers: { "Cache-Control": "no-store, max-age=0", "X-HomeFlix-Request-Id": requestId } });
}

async function inspectUnknownBody(body: ReadableStream<Uint8Array> | null): Promise<{ playlist?: string; body?: ReadableStream<Uint8Array> | null; looksLikeHtml?: boolean }> {
  if (!body) return { body: null };
  const reader = body.getReader();
  const first = await reader.read();
  if (first.done || !first.value) return { body: null };
  const prefix = Buffer.from(first.value).toString("utf8");
  if (!prefix.includes("#EXTM3U") && !prefix.includes("#ENC-AESGCM")) {
    const normalizedPrefix = prefix.trimStart().toLowerCase();
    const looksLikeHtml = normalizedPrefix.startsWith("<!doctype html")
      || normalizedPrefix.startsWith("<html")
      || normalizedPrefix.startsWith("<head")
      || normalizedPrefix.startsWith("<script");
    return { body: prependChunk(first.value, reader), ...(looksLikeHtml ? { looksLikeHtml: true } : {}) };
  }

  const chunks = [Buffer.from(first.value)];
  while (true) {
    const next = await reader.read();
    if (next.done || !next.value) break;
    chunks.push(Buffer.from(next.value));
  }
  return { playlist: Buffer.concat(chunks).toString("utf8") };
}

function prependChunk(first: Uint8Array, reader: ReadableStreamDefaultReader<Uint8Array>): ReadableStream<Uint8Array> {
  return new ReadableStream({
    async start(controller) {
      controller.enqueue(first);
      try {
        while (true) {
          const next = await reader.read();
          if (next.done || !next.value) break;
          controller.enqueue(next.value);
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
    cancel(reason) {
      void reader.cancel(reason);
    },
  });
}

function decryptEncryptedPlaylist(playlist: string, hash: string): string | null {
  if (!playlist.includes("#ENC-AESGCM")) return sanitizePlaylist(playlist);
  if (!hash) return null;
  const iv = /#ENC-AESGCM[^\r\n]*iv=([a-f\d]+)/i.exec(playlist)?.[1];
  if (!iv || iv.length % 2 !== 0) return null;
  const lines = playlist.split(/\r?\n/);
  const markerIndex = lines.findIndex((line) => line.trim().startsWith("#ENC-AESGCM"));
  if (markerIndex < 0) return null;
  const encoded = lines.slice(markerIndex + 1).filter((line) => line.trim() && !line.trim().startsWith("#")).join("").trim();
  if (!encoded) return null;

  try {
    const encrypted = Buffer.from(encoded, "base64");
    if (encrypted.length <= 16) return null;
    const key = createHmac("sha256", "stream-derive-v1").update(hash, "utf8").digest();
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "hex"));
    decipher.setAuthTag(encrypted.subarray(encrypted.length - 16));
    const clearText = Buffer.concat([
      decipher.update(encrypted.subarray(0, encrypted.length - 16)),
      decipher.final(),
    ]).toString("utf8");
    return ensureVodPlaylist(sanitizePlaylist(clearText));
  } catch {
    return null;
  }
}

function sanitizePlaylist(playlist: string): string {
  const lines = playlist.split(/\r?\n/).filter((line) => {
    const trimmed = line.trim();
    return !trimmed.startsWith("#EXT-X-START:") && !trimmed.startsWith("#EXT-X-PROGRAM-DATE-TIME:");
  });
  const headerIndex = lines.findIndex((line) => line.trim() === "#EXTM3U");
  if (headerIndex >= 0) {
    let nextIndex = headerIndex + 1;
    while (nextIndex < lines.length && !lines[nextIndex].trim()) nextIndex += 1;
    if (lines[nextIndex]?.trim() === "#EXT-X-DISCONTINUITY") lines.splice(nextIndex, 1);
  }
  return lines.join("\n");
}

function ensureVodPlaylist(playlist: string): string {
  if (!playlist.includes("#EXTM3U") || !playlist.includes("#EXTINF:")) return playlist;
  let result = playlist;
  if (!result.includes("#EXT-X-PLAYLIST-TYPE:VOD")) result = result.replace("#EXTM3U", "#EXTM3U\n#EXT-X-PLAYLIST-TYPE:VOD");
  if (!result.includes("#EXT-X-ENDLIST")) result = `${result.replace(/\s*$/, "")}\n#EXT-X-ENDLIST\n`;
  return result;
}
