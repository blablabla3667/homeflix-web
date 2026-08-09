import { isApiSource, type ApiSource } from "@/sources/types";

const storageKey = "homeflix.search-history.v1";
const maxItems = 12;

export interface SearchHistoryItem {
  query: string;
  source: ApiSource;
  searchedAt: string;
}

export function listSearchHistory(source?: ApiSource): SearchHistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) as unknown : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isSearchHistoryItem)
      .filter((item) => !source || item.source === source)
      .slice(0, maxItems);
  } catch {
    return [];
  }
}

export function saveSearchHistory(query: string, source: ApiSource) {
  const normalized = query.trim();
  if (!normalized || typeof window === "undefined") return;
  const current = listSearchHistory();
  const next: SearchHistoryItem[] = [
    { query: normalized, source, searchedAt: new Date().toISOString() },
    ...current.filter((item) => !(item.query.toLowerCase() === normalized.toLowerCase() && item.source === source)),
  ].slice(0, maxItems);
  writeHistory(next);
}

export function removeSearchHistory(item: Pick<SearchHistoryItem, "query" | "source">) {
  const next = listSearchHistory().filter((entry) => !(entry.query === item.query && entry.source === item.source));
  writeHistory(next);
}

export function clearSearchHistory() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(storageKey);
    window.dispatchEvent(new Event("homeflix:search-history"));
  } catch {
    // Storage can be unavailable in private browsing or restricted contexts.
  }
}

function writeHistory(items: SearchHistoryItem[]) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(items));
    window.dispatchEvent(new Event("homeflix:search-history"));
  } catch {
    // Search still works when local history cannot be persisted.
  }
}

function isSearchHistoryItem(value: unknown): value is SearchHistoryItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<SearchHistoryItem>;
  return typeof item.query === "string" && Boolean(item.query.trim()) && isApiSource(String(item.source)) && typeof item.searchedAt === "string";
}
