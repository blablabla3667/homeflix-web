import type { ApiSource, Movie } from "@/sources/types";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { normalizeEpisodeName } from "@/services/history/episode-name";

export interface FavoriteRecord {
  userId: string;
  source: ApiSource;
  slug: string;
  name: string;
  posterUrl: string;
  type: string;
  savedAt: string;
}

export interface WatchHistoryRecord {
  userId: string;
  source: ApiSource;
  slug: string;
  episodeName: string;
  name: string;
  posterUrl: string;
  backdropUrl: string;
  embedUrl: string;
  progressSeconds: number;
  totalSeconds: number;
  watchedAt: string;
}

export async function listFavorites(userId: string): Promise<FavoriteRecord[]> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];
  const { data, error } = await client.from("favorites").select("*").eq("user_id", userId).order("saved_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    userId,
    source: normalizeSource(row.api_source),
    slug: String(row.slug ?? ""),
    name: String(row.name ?? ""),
    posterUrl: String(row.poster_url ?? ""),
    type: String(row.type ?? ""),
    savedAt: String(row.saved_at ?? new Date().toISOString()),
  }));
}

export async function upsertFavorite(userId: string, movie: Movie) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase chưa được cấu hình.");
  const { error } = await client.from("favorites").upsert({
    user_id: userId,
    slug: movie.slug,
    name: movie.name,
    poster_url: movie.posterUrl,
    type: movie.type ?? "",
    api_source: toSupabaseSource(movie.source),
    saved_at: new Date().toISOString(),
  }, { onConflict: "user_id,api_source,slug" });
  if (error) throw error;
}

export async function deleteFavorite(userId: string, source: ApiSource, slug: string) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase chưa được cấu hình.");
  const { error } = await client.from("favorites").delete().eq("user_id", userId).eq("api_source", toSupabaseSource(source)).eq("slug", slug);
  if (error) throw error;
}

export async function clearFavorites(userId: string) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase chưa được cấu hình.");
  const { error } = await client.from("favorites").delete().eq("user_id", userId);
  if (error) throw error;
}

export async function listWatchHistory(userId: string): Promise<WatchHistoryRecord[]> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];
  const { data, error } = await client.from("watch_history").select("*").eq("user_id", userId).order("watched_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    userId,
    source: normalizeSource(row.api_source),
    slug: String(row.slug ?? ""),
    episodeName: normalizeEpisodeName(String(row.episode_name ?? "Full")),
    name: String(row.name ?? ""),
    posterUrl: String(row.poster_url ?? ""),
    backdropUrl: String(row.backdrop_url ?? ""),
    embedUrl: String(row.embed_url ?? ""),
    progressSeconds: toNumber(row.progress_seconds),
    totalSeconds: toNumber(row.total_seconds),
    watchedAt: String(row.watched_at ?? new Date().toISOString()),
  }));
}

export async function upsertWatchHistory(userId: string, entry: Omit<WatchHistoryRecord, "userId">) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase chưa được cấu hình.");
  const episodeName = normalizeEpisodeName(entry.episodeName);
  const { error } = await client.from("watch_history").upsert({
    user_id: userId,
    api_source: toSupabaseSource(entry.source),
    slug: entry.slug,
    episode_name: episodeName,
    name: entry.name,
    poster_url: entry.posterUrl,
    backdrop_url: entry.backdropUrl,
    embed_url: entry.embedUrl,
    progress_seconds: Math.round(entry.progressSeconds),
    total_seconds: Math.round(entry.totalSeconds),
    watched_at: entry.watchedAt,
  }, { onConflict: "user_id,api_source,slug,episode_name" });
  if (error) throw error;
}

export async function deleteWatchHistory(userId: string, source: ApiSource, slug: string, episodeName: string) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase chưa được cấu hình.");
  const normalizedEpisodeName = normalizeEpisodeName(episodeName);
  const legacyEpisodeName = normalizedEpisodeName.replace(/^Tập\s+/u, "");
  const episodeNames = /^FULL$/u.test(legacyEpisodeName) ? [normalizedEpisodeName, "FULL", "Full", "full"] : [normalizedEpisodeName, legacyEpisodeName];
  const { error } = await client.from("watch_history").delete().eq("user_id", userId).eq("api_source", toSupabaseSource(source)).eq("slug", slug).in("episode_name", episodeNames);
  if (error) throw error;
}

export async function clearWatchHistory(userId: string) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase chưa được cấu hình.");
  const { error } = await client.from("watch_history").delete().eq("user_id", userId);
  if (error) throw error;
}

function normalizeSource(value: unknown): ApiSource {
  const source = String(value ?? "").toLowerCase();
  if (source === "ophim") return "ophim";
  if (source === "kkphim") return "kkphim";
  return "nguonc";
}

function toSupabaseSource(source: ApiSource) {
  return source === "nguonc" ? "nguonC" : source;
}

function toNumber(value: unknown) {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}
