import type { ApiSource, Movie } from "@/sources/types";
import { clearLocalFavorites, listLocalFavorites, removeLocalFavorite, saveLocalFavorite, type LocalFavorite } from "@/services/favorites/favorites-storage";
import { clearLocalProgress, listLocalProgress, removeLocalProgress, saveLocalProgress, type LocalWatchProgress } from "@/services/history/history-storage";
import { normalizeEpisodeName } from "@/services/history/episode-name";
import { clearFavorites, clearWatchHistory, deleteFavorite, deleteWatchHistory, listFavorites, listWatchHistory, upsertFavorite, upsertWatchHistory, type FavoriteRecord, type WatchHistoryRecord } from "@/services/supabase/data-service";

const queueStorageKey = "homeflix:sync-queue:v1";
const tombstoneStorageKey = "homeflix:sync-tombstones:v1";

export type FavoriteSyncPayload = { source: ApiSource; slug: string; name: string; posterUrl: string; type: string };
export type HistorySyncPayload = Omit<WatchHistoryRecord, "userId">;

type SyncOperation =
  | { id: string; userId: string; kind: "favorite-upsert"; payload: FavoriteSyncPayload; createdAt: string; attempts: number }
  | { id: string; userId: string; kind: "favorite-delete"; payload: Pick<FavoriteSyncPayload, "source" | "slug">; createdAt: string; attempts: number }
  | { id: string; userId: string; kind: "favorite-clear"; payload: Record<string, never>; createdAt: string; attempts: number }
  | { id: string; userId: string; kind: "history-upsert"; payload: HistorySyncPayload; createdAt: string; attempts: number }
  | { id: string; userId: string; kind: "history-delete"; payload: Pick<HistorySyncPayload, "source" | "slug" | "episodeName">; createdAt: string; attempts: number }
  | { id: string; userId: string; kind: "history-clear"; payload: Record<string, never>; createdAt: string; attempts: number };

let activeFlush: Promise<void> | null = null;

export async function syncFavoriteChange(userId: string, movie: Movie, active: boolean) {
  if (active) {
    saveLocalFavorite(movie, userId);
    clearTombstone(favoriteIdentity(userId, movie.source, movie.slug));
    clearTombstone(favoriteWildcard(userId));
  } else {
    removeLocalFavorite(movie.source, movie.slug, userId);
    addTombstone(favoriteIdentity(userId, movie.source, movie.slug));
  }
  if (userId !== "guest") {
    enqueue(active
      ? { userId, kind: "favorite-upsert", payload: toFavoritePayload(movie) }
      : { userId, kind: "favorite-delete", payload: { source: movie.source, slug: movie.slug } });
    await flushSyncQueue(userId);
  }
}

export async function syncWatchProgress(userId: string, entry: HistorySyncPayload) {
  const normalizedEntry = { ...entry, episodeName: normalizeEpisodeName(entry.episodeName) };
  saveLocalProgress({ ...normalizedEntry, userId });
  clearTombstone(historyIdentity(userId, normalizedEntry.source, normalizedEntry.slug, normalizedEntry.episodeName));
  clearTombstone(historyWildcard(userId));
  if (userId !== "guest") {
    enqueue({ userId, kind: "history-upsert", payload: normalizedEntry });
    await flushSyncQueue(userId);
  }
}

export async function syncHistoryDelete(userId: string, input: Pick<HistorySyncPayload, "source" | "slug" | "episodeName">) {
  const normalizedInput = { ...input, episodeName: normalizeEpisodeName(input.episodeName) };
  removeLocalProgress(normalizedInput, userId);
  addTombstone(historyIdentity(userId, normalizedInput.source, normalizedInput.slug, normalizedInput.episodeName));
  if (userId !== "guest") {
    enqueue({ userId, kind: "history-delete", payload: normalizedInput });
    await flushSyncQueue(userId);
  }
}

export async function syncFavoriteClear(userId: string) {
  clearLocalFavorites(userId);
  addTombstone(favoriteWildcard(userId));
  if (userId !== "guest") {
    enqueue({ userId, kind: "favorite-clear", payload: {} });
    await flushSyncQueue(userId);
  }
}

export async function syncHistoryClear(userId: string) {
  clearLocalProgress(userId);
  addTombstone(historyWildcard(userId));
  if (userId !== "guest") {
    enqueue({ userId, kind: "history-clear", payload: {} });
    await flushSyncQueue(userId);
  }
}

export async function hydrateFavorites(userId: string): Promise<FavoriteRecord[]> {
  const local = listLocalFavorites(userId).map(localFavoriteToRecord);
  if (userId === "guest") return local;
  await flushSyncQueue(userId);
  const remote = await listFavorites(userId);
  for (const entry of remote) {
    if (isTombstoned(favoriteIdentity(userId, entry.source, entry.slug))) continue;
    const existing = local.find((item) => item.source === entry.source && item.slug === entry.slug);
    if (!existing || existing.savedAt < entry.savedAt) saveLocalFavorite(favoriteRecordToMovie(entry), userId);
  }
  return mergeFavorites([...local, ...remote], userId);
}

export async function hydrateHistory(userId: string): Promise<WatchHistoryRecord[]> {
  const local = listLocalProgress(userId).map(localHistoryToRecord);
  if (userId === "guest") return local;
  await flushSyncQueue(userId);
  const remote = await listWatchHistory(userId);
  for (const entry of remote) {
    if (isTombstoned(historyIdentity(userId, entry.source, entry.slug, entry.episodeName))) continue;
    const existing = local.find((item) => historyIdentity(userId, item.source, item.slug, item.episodeName) === historyIdentity(userId, entry.source, entry.slug, entry.episodeName));
    if (!existing || existing.watchedAt < entry.watchedAt) saveLocalProgress({ ...entry });
  }
  return mergeHistory([...local, ...remote], userId);
}

export function startSyncCoordinator(userId: string) {
  if (typeof window === "undefined" || userId === "guest") return () => undefined;
  const flush = () => { void flushSyncQueue(userId); };
  window.addEventListener("online", flush);
  window.addEventListener("focus", flush);
  flush();
  return () => {
    window.removeEventListener("online", flush);
    window.removeEventListener("focus", flush);
  };
}

export async function flushSyncQueue(userId?: string): Promise<void> {
  if (activeFlush) return activeFlush;
  activeFlush = (async () => {
    if (typeof window === "undefined" || window.navigator.onLine === false) return;
    const queue = readQueue();
    const remaining: SyncOperation[] = [];
    for (const operation of queue) {
      if (userId && operation.userId !== userId) {
        remaining.push(operation);
        continue;
      }
      try {
        await runOperation(operation);
        if (operation.kind === "favorite-clear") clearTombstone(favoriteWildcard(operation.userId));
        if (operation.kind === "history-clear") clearTombstone(historyWildcard(operation.userId));
      } catch {
        remaining.push({ ...operation, attempts: operation.attempts + 1 });
      }
    }
    writeQueue(remaining);
  })().finally(() => { activeFlush = null; });
  return activeFlush;
}

function enqueue(input: { userId: string; kind: SyncOperation["kind"]; payload: SyncOperation["payload"] }) {
  if (typeof window === "undefined") return;
  const operation = { ...input, id: crypto.randomUUID(), createdAt: new Date().toISOString(), attempts: 0 } as SyncOperation;
  const key = operationKey(operation);
  let queue = readQueue();
  if (operation.kind.endsWith("-clear")) queue = queue.filter((item) => item.userId !== operation.userId || !item.kind.startsWith(operation.kind.split("-")[0]));
  queue = queue.filter((item) => operationKey(item) !== key);
  queue.push(operation);
  writeQueue(queue);
}

async function runOperation(operation: SyncOperation) {
  switch (operation.kind) {
    case "favorite-upsert": return upsertFavorite(operation.userId, operation.payload as Movie);
    case "favorite-delete": return deleteFavorite(operation.userId, operation.payload.source, operation.payload.slug);
    case "favorite-clear": return clearFavorites(operation.userId);
    case "history-upsert": return upsertWatchHistory(operation.userId, operation.payload);
    case "history-delete": return deleteWatchHistory(operation.userId, operation.payload.source, operation.payload.slug, operation.payload.episodeName);
    case "history-clear": return clearWatchHistory(operation.userId);
  }
}

function readQueue(): SyncOperation[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(queueStorageKey) || "[]");
    return Array.isArray(value) ? value as SyncOperation[] : [];
  } catch {
    return [];
  }
}

function writeQueue(queue: SyncOperation[]) {
  if (typeof window !== "undefined") window.localStorage.setItem(queueStorageKey, JSON.stringify(queue));
}

function operationKey(operation: SyncOperation) {
  if (operation.kind === "favorite-upsert" || operation.kind === "favorite-delete") return `${operation.userId}:favorite:${operation.payload.source}:${operation.payload.slug}`;
  if (operation.kind === "history-upsert" || operation.kind === "history-delete") return `${operation.userId}:history:${operation.payload.source}:${operation.payload.slug}:${normalizeEpisodeName(operation.payload.episodeName)}`;
  return `${operation.userId}:${operation.kind}`;
}

function readTombstones() {
  if (typeof window === "undefined") return {} as Record<string, string>;
  try { return JSON.parse(window.localStorage.getItem(tombstoneStorageKey) || "{}") as Record<string, string>; } catch { return {}; }
}

function addTombstone(key: string) {
  if (typeof window === "undefined") return;
  const tombstones = readTombstones();
  tombstones[key] = new Date().toISOString();
  window.localStorage.setItem(tombstoneStorageKey, JSON.stringify(tombstones));
}

function clearTombstone(key: string) {
  if (typeof window === "undefined") return;
  const tombstones = readTombstones();
  delete tombstones[key];
  window.localStorage.setItem(tombstoneStorageKey, JSON.stringify(tombstones));
}

function isTombstoned(key: string) {
  return Boolean(readTombstones()[key]);
}

function favoriteIdentity(userId: string, source: ApiSource, slug: string) { return `${userId}:favorite:${source}:${slug}`; }
function historyIdentity(userId: string, source: ApiSource, slug: string, episodeName: string) { return `${userId}:history:${source}:${slug}:${normalizeEpisodeName(episodeName)}`; }
function favoriteWildcard(userId: string) { return `${userId}:favorite:*`; }
function historyWildcard(userId: string) { return `${userId}:history:*`; }

function toFavoritePayload(movie: Movie): FavoriteSyncPayload { return { source: movie.source, slug: movie.slug, name: movie.name, posterUrl: movie.posterUrl, type: movie.type || "" }; }
function favoriteRecordToMovie(entry: FavoriteRecord): Movie { return { source: entry.source, slug: entry.slug, name: entry.name, posterUrl: entry.posterUrl, type: entry.type }; }
function localFavoriteToRecord(entry: LocalFavorite): FavoriteRecord { return { userId: entry.userId || "guest", source: entry.source, slug: entry.slug, name: entry.name, posterUrl: entry.posterUrl, type: entry.type, savedAt: entry.savedAt }; }
function localHistoryToRecord(entry: LocalWatchProgress): WatchHistoryRecord { return { userId: entry.userId || "guest", source: entry.source, slug: entry.slug, episodeName: normalizeEpisodeName(entry.episodeName), name: entry.name || entry.slug, posterUrl: entry.posterUrl || "", backdropUrl: entry.backdropUrl || "", embedUrl: "", progressSeconds: entry.progressSeconds, totalSeconds: entry.totalSeconds, watchedAt: entry.watchedAt }; }

function mergeFavorites(entries: FavoriteRecord[], userId: string) {
  if (isTombstoned(favoriteWildcard(userId))) return [];
  const merged = new Map<string, FavoriteRecord>();
  for (const entry of entries) {
    if (isTombstoned(favoriteIdentity(userId, entry.source, entry.slug))) continue;
    const key = `${entry.source}:${entry.slug}`;
    const current = merged.get(key);
    if (!current || current.savedAt < entry.savedAt) merged.set(key, { ...entry, userId });
  }
  return [...merged.values()].sort((left, right) => right.savedAt.localeCompare(left.savedAt));
}

function mergeHistory(entries: WatchHistoryRecord[], userId: string) {
  if (isTombstoned(historyWildcard(userId))) return [];
  const merged = new Map<string, WatchHistoryRecord>();
  for (const rawEntry of entries) {
    const entry = { ...rawEntry, episodeName: normalizeEpisodeName(rawEntry.episodeName) };
    if (isTombstoned(historyIdentity(userId, entry.source, entry.slug, entry.episodeName))) continue;
    const key = `${entry.source}:${entry.slug}:${entry.episodeName}`;
    const current = merged.get(key);
    if (!current || current.watchedAt < entry.watchedAt) merged.set(key, { ...entry, userId });
  }
  return [...merged.values()].sort((left, right) => right.watchedAt.localeCompare(left.watchedAt));
}
