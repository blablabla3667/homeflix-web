import type { ApiSource, Movie } from "@/sources/types";

const storageKey = "homeflix:favorites";

export interface LocalFavorite {
  userId?: string;
  source: ApiSource;
  slug: string;
  name: string;
  posterUrl: string;
  type: string;
  savedAt: string;
}

export function listLocalFavorites(userId = "guest") {
  if (typeof window === "undefined") return [];
  return Object.values(readRaw()).filter((favorite) => (favorite.userId || "guest") === userId).sort((left, right) => right.savedAt.localeCompare(left.savedAt));
}

export function hasLocalFavorite(source: ApiSource, slug: string, userId = "guest") {
  return listLocalFavorites(userId).some((favorite) => favorite.source === source && favorite.slug === slug);
}

export function saveLocalFavorite(movie: Movie, userId = "guest") {
  if (typeof window === "undefined") return;
  const raw = readRaw();
  const favorite: LocalFavorite = { userId, source: movie.source, slug: movie.slug, name: movie.name, posterUrl: movie.posterUrl, type: movie.type || "", savedAt: new Date().toISOString() };
  raw[favoriteKey(favorite)] = favorite;
  window.localStorage.setItem(storageKey, JSON.stringify(raw));
  window.dispatchEvent(new CustomEvent("homeflix:favorites-changed"));
}

export function removeLocalFavorite(source: ApiSource, slug: string, userId = "guest") {
  if (typeof window === "undefined") return;
  const raw = readRaw();
  delete raw[favoriteKey({ source, slug, userId })];
  window.localStorage.setItem(storageKey, JSON.stringify(raw));
  window.dispatchEvent(new CustomEvent("homeflix:favorites-changed"));
}

export function migrateGuestFavorites(userId: string) {
  if (typeof window === "undefined" || !userId || userId === "guest") return;
  const raw = readRaw();
  for (const favorite of Object.values(raw)) {
    if ((favorite.userId || "guest") !== "guest") continue;
    const key = favoriteKey({ ...favorite, userId });
    if (!raw[key] || raw[key].savedAt < favorite.savedAt) raw[key] = { ...favorite, userId };
  }
  window.localStorage.setItem(storageKey, JSON.stringify(raw));
  window.dispatchEvent(new CustomEvent("homeflix:favorites-changed"));
}

export function clearLocalFavorites(userId = "guest") {
  if (typeof window === "undefined") return;
  const raw = readRaw();
  for (const [key, favorite] of Object.entries(raw)) {
    if ((favorite.userId || "guest") === userId) delete raw[key];
  }
  window.localStorage.setItem(storageKey, JSON.stringify(raw));
  window.dispatchEvent(new CustomEvent("homeflix:favorites-changed"));
}

function readRaw() {
  try {
    return JSON.parse(window.localStorage.getItem(storageKey) || "{}") as Record<string, LocalFavorite>;
  } catch {
    return {};
  }
}

function favoriteKey(input: Pick<LocalFavorite, "source" | "slug"> & { userId?: string }) {
  return `${input.userId || "guest"}:${input.source}:${input.slug}`;
}
