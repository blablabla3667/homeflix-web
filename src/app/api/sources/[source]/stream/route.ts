import { randomUUID } from "node:crypto";
import { extractEmbedStream, type ExtractedStream } from "@/lib/stream-extractor";
import { issuePlaybackToken } from "@/lib/playback-token";
import { isAllowedPublicUrl } from "@/lib/public-url";
import { getMovieSource } from "@/sources/registry";
import { isApiSource, isDirectMediaUrl, type ApiSource, type EpisodeItem } from "@/sources/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ source: string }> }) {
  const { source: rawSource } = await params;
  const requestId = randomUUID();
  if (!isApiSource(rawSource)) return streamError("STREAM_RESOLVE_FAILED", "Unknown movie source", 404, requestId);
  const query = new URL(request.url).searchParams;
  const rawUrl = query.get("url")?.trim() || "";
  const slug = query.get("slug")?.trim() || "";
  const episodeName = query.get("episode")?.trim() || "";
  const serverName = query.get("server")?.trim() || "";
  if (!rawUrl && (!slug || !episodeName)) return streamError("STREAM_RESOLVE_FAILED", "Thiếu episode resolver input.", 400, requestId);

  try {
    const streamCandidates = rawUrl ? [rawUrl] : await findEpisodeStreams(rawSource, slug, episodeName, serverName);
    const stream = await resolveStreamCandidates(streamCandidates, rawSource);
    const target = new URL(stream.url);
    if (!isAllowedPublicUrl(target)) throw new Error("Playback URL không được phép.");
    // Keep the wrapper page's origin when a provider exposes the actual
    // manifest through a player page (for example player.phimapi.com). The
    // player uses that page as Referer when it requests the nested manifest.
    const refererOrigin = stream.refererOrigin || target.origin;
    const issued = issuePlaybackToken({ source: rawSource, type: stream.type, url: target.toString(), hash: stream.hash, refererOrigin });
    return Response.json({ type: stream.type, token: issued.token, url: target.toString(), host: issued.host, expiresAt: issued.expiresAt, requestId }, {
      headers: { "Cache-Control": "no-store, max-age=0", "X-HomeFlix-Request-Id": requestId },
    });
  } catch (error) {
    return streamError("STREAM_RESOLVE_FAILED", error instanceof Error ? error.message : "Không thể lấy direct stream.", 502, requestId);
  }
}

async function findEpisodeStreams(source: ApiSource, slug: string, episodeName: string, serverName: string): Promise<string[]> {
  const movie = await getMovieSource(source).getMovieDetail({ slug });
  if (!movie) throw new Error("Không tìm thấy phim để resolve episode.");
  const serverEpisodes = serverName
    ? movie.episodes.filter((server) => normalizeText(server.name) === normalizeText(serverName))
    : movie.episodes;
  const episode = serverEpisodes.flatMap((server) => server.episodes).find((candidate) => isSameEpisode(candidate, episodeName));
  const candidates = [episode?.m3u8Url?.trim(), episode?.embedUrl?.trim()].filter((value): value is string => Boolean(value));
  if (!candidates.length) throw new Error("Episode không có direct stream hoặc embed resolver.");
  return [...new Set(candidates)];
}

async function resolveStreamCandidates(candidates: string[], source: ApiSource): Promise<ExtractedStream> {
  let lastError: unknown = null;
  for (let index = 0; index < candidates.length; index += 1) {
    const streamInput = candidates[index];
    try {
      if (!isDirectMediaUrl(streamInput)) return await extractEmbedStream(streamInput, source);
      const direct = directStream(streamInput);
      // Keep direct m3u8 as the primary path. Only probe it when the source
      // also provides an embed fallback, so normal direct-only episodes stay fast.
      if (index === 0 && candidates.length > 1) await assertDirectStreamAvailable(direct.url);
      return direct;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Không thể lấy direct stream.");
}

async function assertDirectStreamAvailable(value: string): Promise<void> {
  const target = new URL(value);
  try {
    const response = await fetchDirectTarget(target);
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`Direct stream trả về HTTP ${response.status}.`);
    }
    await response.body?.cancel();
  } catch (error) {
    if (target.protocol === "https:" && isKnownInsecureStreamHost(target.hostname)) {
      const insecureTarget = new URL(target.toString());
      insecureTarget.protocol = "http:";
      const response = await fetchDirectTarget(insecureTarget);
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`Direct stream trả về HTTP ${response.status}.`);
      }
      await response.body?.cancel();
      return;
    }
    throw error;
  }
}

async function fetchDirectTarget(initialTarget: URL): Promise<Response> {
  let current = new URL(initialTarget.toString());
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (!isAllowedPublicUrl(current)) throw new Error("Direct stream host không được phép.");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    let response: Response;
    try {
      response = await fetch(current, {
        cache: "no-store",
        headers: {
          Accept: "*/*",
          Origin: current.origin,
          Referer: `${current.origin}/`,
          "User-Agent": "Mozilla/5.0 HomeFlix Web Player",
        },
        redirect: "manual",
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") throw new Error("Direct stream phản hồi quá lâu.");
      throw error;
    } finally {
      clearTimeout(timeout);
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Direct stream chuyển hướng không hợp lệ.");
      current = new URL(location, current);
      continue;
    }
    return response;
  }
  throw new Error("Direct stream chuyển hướng quá nhiều lần.");
}

function isKnownInsecureStreamHost(hostname: string): boolean {
  return /^vip\.opstream\d+\.com$/i.test(hostname)
    || hostname.toLowerCase() === "s3.phim1280.tv"
    || /^v\d+\.kkphimplayer\d+\.com$/i.test(hostname);
}

function isSameEpisode(candidate: EpisodeItem, requested: string) {
  if (candidate.slug === requested || normalizeText(candidate.name) === normalizeText(requested)) return true;
  const candidateNumber = (candidate.slug ? episodeNumber(candidate.slug) : null) ?? episodeNumber(candidate.name);
  const requestedNumber = episodeNumber(requested);
  return candidateNumber !== null && requestedNumber !== null && candidateNumber === requestedNumber;
}

function normalizeText(value: string) {
  return value.trim().toLowerCase().replace(/^tập\s*/u, "").replace(/^episode\s*/i, "").replace(/^ep\s*/i, "").replace(/\s+/g, " ");
}

function episodeNumber(value: string) {
  const normalized = value.trim().toLowerCase();
  const match = normalized.match(/(?:tập|tap|episode|ep)[\s_-]*(\d+)$/u) || normalized.match(/^(\d+)$/u);
  return match ? Number(match[1]) : null;
}

function directStream(value: string): Extract<ExtractedStream, { type: "hls" | "mp4" }> {
  const target = new URL(value);
  if (!isAllowedPublicUrl(target)) throw new Error("Direct stream host không được phép.");
  const type = /\.mp4(?:$|[?#])/i.test(target.toString()) ? "mp4" : "hls";
  return { type, url: target.toString(), ...(target.searchParams.get("hash") ? { hash: target.searchParams.get("hash") || "" } : {}) };
}

function streamError(code: string, error: string, status: number, requestId: string) {
  return Response.json({ error, code, requestId }, { status, headers: { "Cache-Control": "no-store, max-age=0", "X-HomeFlix-Request-Id": requestId } });
}
