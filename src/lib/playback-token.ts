import { createHmac, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { isAllowedPublicUrl } from "@/lib/public-url";
import { isApiSource, type ApiSource } from "@/sources/types";

export type PlaybackMediaType = "hls" | "mp4";
export type PlaybackSource = ApiSource | "iptv";
export type PlaybackHeaders = Partial<Record<"User-Agent" | "Referer" | "Origin", string>>;

export interface PlaybackTokenInput {
  source: PlaybackSource;
  type: PlaybackMediaType;
  url: string;
  hash?: string;
  refererOrigin?: string;
  headers?: PlaybackHeaders;
}

export interface PlaybackTokenPayload extends PlaybackTokenInput {
  version: 1;
  expiresAt: number;
}

const tokenLifetimeSeconds = 300;
const developmentSecret = "homeflix-local-playback-secret";

export function issuePlaybackToken(input: PlaybackTokenInput, ttlSeconds = tokenLifetimeSeconds) {
  const target = new URL(input.url);
  if (!isAllowedPublicUrl(target)) throw new Error("Playback URL không được phép.");
  const expiresAt = Math.floor(Date.now() / 1000) + Math.max(30, Math.min(ttlSeconds, 900));
  const payload: PlaybackTokenPayload = {
    version: 1,
    source: input.source,
    type: input.type,
    url: target.toString(),
    ...(input.hash ? { hash: input.hash.slice(0, 512) } : {}),
    ...(input.refererOrigin ? { refererOrigin: input.refererOrigin } : {}),
    ...(input.headers ? { headers: compactHeaders(input.headers) } : {}),
    expiresAt,
  };
  const encodedPayload = encodePayload(payload);
  return {
    token: `${encodedPayload}.${sign(encodedPayload)}`,
    expiresAt: expiresAt * 1000,
    host: target.host,
  };
}

export function verifyPlaybackToken(token: string): PlaybackTokenPayload | null {
  const [encodedPayload, signature, ...rest] = token.split(".");
  if (!encodedPayload || !signature || rest.length > 0) return null;
  const expected = sign(encodedPayload);
  try {
    const actualBytes = Buffer.from(signature, "base64url");
    const expectedBytes = Buffer.from(expected, "base64url");
    if (actualBytes.length !== expectedBytes.length || !timingSafeEqual(actualBytes, expectedBytes)) return null;
  } catch {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8")) as Partial<PlaybackTokenPayload>;
    if (payload.version !== 1 || (payload.type !== "hls" && payload.type !== "mp4") || !isPlaybackSource(payload.source) || typeof payload.url !== "string" || typeof payload.expiresAt !== "number" || !Number.isFinite(payload.expiresAt)) return null;
    if (payload.expiresAt <= Math.floor(Date.now() / 1000)) return null;
    const target = new URL(payload.url);
    if (!isAllowedPublicUrl(target)) return null;
    return payload as PlaybackTokenPayload;
  } catch {
    return null;
  }
}

function isPlaybackSource(value: unknown): value is PlaybackSource {
  return value === "iptv" || isApiSource(String(value));
}

function compactHeaders(headers: PlaybackHeaders): PlaybackHeaders {
  const result: PlaybackHeaders = {};
  for (const key of ["User-Agent", "Referer", "Origin"] as const) {
    const value = headers[key]?.trim();
    if (value) result[key] = value.slice(0, 512);
  }
  return result;
}

function encodePayload(payload: PlaybackTokenPayload) {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

function sign(value: string) {
  return createHmac("sha256", tokenSecret()).update(value, "utf8").digest("base64url");
}

function tokenSecret() {
  return process.env.HOMEFLIX_STREAM_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || developmentSecret;
}
