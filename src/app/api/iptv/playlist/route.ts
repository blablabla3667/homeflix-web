import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAllowedPublicUrl } from "@/lib/public-url";
import { createIptvChannel, findRemoteIptvUrls, parseIptvText, type IptvChannel } from "@/services/iptv/playlist-parser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const requestId = randomUUID();
  const rawUrl = request.nextUrl.searchParams.get("url")?.trim() || "";
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return errorResponse("IPTV_PARSE_FAILED", "URL playlist không hợp lệ.", 400, requestId);
  }
  if (!isAllowedPublicUrl(url)) return errorResponse("IPTV_PARSE_FAILED", "URL playlist không được phép.", 400, requestId);

  try {
    const channels = await fetchPlaylist(url.toString(), new Set<string>(), 0);
    return NextResponse.json({ url: url.toString(), channels, count: channels.length, requestId }, { headers: responseHeaders(requestId) });
  } catch (error) {
    return errorResponse("IPTV_PARSE_FAILED", error instanceof Error ? error.message : "Không thể đọc playlist IPTV.", 502, requestId);
  }
}

async function fetchPlaylist(url: string, visited: Set<string>, depth: number): Promise<IptvChannel[]> {
  if (depth > 3 || visited.has(url)) return [];
  visited.add(url);
  const fetched = await fetchPlaylistResponse(url);
  const response = fetched.response;
  if (!response.ok) throw new Error(`Playlist IPTV trả về HTTP ${response.status}.`);
  const body = await response.text();
  if (body.length > 8_000_000) throw new Error("Playlist IPTV vượt quá giới hạn 8 MB.");

  const parsedChannels = parseIptvText(body, fetched.url);
  const channels = parsedChannels.length === 0 && /^#EXTM3U\b/iu.test(body.trimStart()) && /#EXT-X-/iu.test(body)
    ? [createIptvChannel({ name: directStreamName(fetched.url), url: fetched.url, group: "Trực tiếp", headers: {}, manifestType: "hls" })]
    : parsedChannels;
  const remoteUrls = findRemoteIptvUrls(body, fetched.url).filter((remoteUrl) => {
    try { return isAllowedPublicUrl(new URL(remoteUrl)); } catch { return false; }
  });
  const remoteChannels = (await Promise.all(remoteUrls.map((remoteUrl) => fetchPlaylist(remoteUrl, visited, depth + 1)))).flat();
  return dedupeChannels([...channels, ...remoteChannels]);
}

async function fetchPlaylistResponse(initialUrl: string): Promise<{ response: Response; url: string }> {
  let current = new URL(initialUrl);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (!isAllowedPublicUrl(current)) throw new Error("Redirect playlist IPTV không được phép.");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    let response: Response;
    try {
      response = await fetch(current, {
        cache: "no-store",
        redirect: "manual",
        headers: { Accept: "application/json, text/plain, */*", "User-Agent": "HomeFlix Web IPTV" },
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw new Error("Playlist IPTV phản hồi quá lâu.");
      throw error;
    } finally {
      clearTimeout(timeout);
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Redirect playlist IPTV thiếu location.");
      current = new URL(location, current);
      continue;
    }
    return { response, url: current.toString() };
  }
  throw new Error("Playlist IPTV redirect quá nhiều lần.");
}

function dedupeChannels(channels: IptvChannel[]) {
  const seen = new Set<string>();
  return channels.filter((channel) => {
    const key = `${channel.name.toLowerCase()}|${channel.url}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function directStreamName(value: string) {
  try {
    const url = new URL(value);
    const fileName = decodeURIComponent(url.pathname.split("/").filter(Boolean).at(-1) || "").replace(/\.m3u8$/iu, "").replaceAll(/[-_]+/gu, " ").trim();
    return fileName || url.hostname;
  } catch {
    return "Kênh trực tiếp";
  }
}

function responseHeaders(requestId: string) {
  return { "Cache-Control": "no-store, max-age=0", "X-HomeFlix-Request-Id": requestId };
}

function errorResponse(code: string, error: string, status: number, requestId: string) {
  return NextResponse.json({ error, code, requestId }, { status, headers: responseHeaders(requestId) });
}
