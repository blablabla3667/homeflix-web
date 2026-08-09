import type { ApiSource } from "@/sources/types";
import { normalizeEpisodeName } from "@/services/history/episode-name";

const storageKey = "homeflix:history";

export interface LocalWatchProgress {
  userId?: string;
  source: ApiSource;
  slug: string;
  episodeName: string;
  progressSeconds: number;
  totalSeconds: number;
  watchedAt: string;
  name?: string;
  posterUrl?: string;
  backdropUrl?: string;
  embedUrl?: string;
}

export function getLocalProgress(input: Pick<LocalWatchProgress, "source" | "slug" | "episodeName">, userId = "guest"): LocalWatchProgress | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = readRaw();
    return raw[historyKey(input, userId)] || (userId === "guest" ? null : raw[historyKey(input, "guest")] || null);
  } catch {
    return null;
  }
}

export function saveLocalProgress(progress: LocalWatchProgress) {
  if (typeof window === "undefined") return;
  try {
    const raw = readRaw();
    const scoped = { ...progress, userId: progress.userId || "guest", episodeName: normalizeEpisodeName(progress.episodeName) };
    raw[historyKey(scoped, scoped.userId)] = scoped;
    window.localStorage.setItem(storageKey, JSON.stringify(raw));
    window.dispatchEvent(new CustomEvent("homeflix:history-changed"));
  } catch {
    // Local storage can be unavailable in private browsing or blocked contexts.
  }
}

export function listLocalProgress(userId = "guest") {
  if (typeof window === "undefined") return [];
  return Object.values(readRaw()).filter((entry) => (entry.userId || "guest") === userId).sort((left, right) => right.watchedAt.localeCompare(left.watchedAt));
}

export function removeLocalProgress(input: Pick<LocalWatchProgress, "source" | "slug" | "episodeName">, userId = "guest") {
  if (typeof window === "undefined") return;
  try {
    const raw = readRaw();
    delete raw[historyKey(input, userId)];
    window.localStorage.setItem(storageKey, JSON.stringify(raw));
    window.dispatchEvent(new CustomEvent("homeflix:history-changed"));
  } catch {
    // Storage exception
  }
}

export function migrateGuestProgress(userId: string) {
  if (typeof window === "undefined" || !userId || userId === "guest") return;
  const raw = readRaw();
  for (const entry of Object.values(raw)) {
    if ((entry.userId || "guest") !== "guest") continue;
    const key = historyKey(entry, userId);
    const existing = raw[key];
    if (!existing || existing.watchedAt < entry.watchedAt) raw[key] = { ...entry, userId };
  }
  window.localStorage.setItem(storageKey, JSON.stringify(raw));
  window.dispatchEvent(new CustomEvent("homeflix:history-changed"));
}

export function clearLocalProgress(userId = "guest") {
  if (typeof window === "undefined") return;
  try {
    const raw = readRaw();
    for (const [key, entry] of Object.entries(raw)) {
      if ((entry.userId || "guest") === userId) delete raw[key];
    }
    window.localStorage.setItem(storageKey, JSON.stringify(raw));
    window.dispatchEvent(new CustomEvent("homeflix:history-changed"));
  } catch {
    // Storage exception
  }
}

export function historyIdentity(input: Pick<LocalWatchProgress, "source" | "slug" | "episodeName"> & { userId?: string }) {
  return historyKey(input, input.userId || "guest");
}

function readRaw() {
  let parsed: Record<string, LocalWatchProgress>;
  try {
    parsed = JSON.parse(window.localStorage.getItem(storageKey) || "{}") as Record<string, LocalWatchProgress>;
  } catch {
    return {};
  }

  const normalized: Record<string, LocalWatchProgress> = {};
  for (const entry of Object.values(parsed || {})) {
    if (!entry || typeof entry !== "object") continue;
    const scoped = { ...entry, userId: entry.userId || "guest", episodeName: normalizeEpisodeName(entry.episodeName) };
    const key = historyKey(scoped, scoped.userId);
    const current = normalized[key];
    if (!current || current.watchedAt < scoped.watchedAt) normalized[key] = scoped;
  }
  return normalized;
}

function historyKey(input: Pick<LocalWatchProgress, "source" | "slug" | "episodeName">, userId: string) {
  return `${userId}:${input.source}:${input.slug}:${normalizeEpisodeName(input.episodeName)}`;
}
