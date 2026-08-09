import type { ApiSource } from "@/sources/types";

export const settingsStorageKey = "homeflix:settings";
export const defaultSourceCookieKey = "homeflix-default-source";

export type PreferredQuality = "auto" | "4k" | "fullhd" | "hd";

export interface AppSettings {
  defaultSource: ApiSource;
  askBeforeResume: boolean;
  autoPlayNextEpisode: boolean;
  keepScreenAwake: boolean;
  blurBottomNavigation: boolean;
  preferredQuality: PreferredQuality;
  reducedMotion: boolean;
  compactMovieCards: boolean;
}

const defaultSettings: AppSettings = {
  defaultSource: "nguonc",
  askBeforeResume: true,
  autoPlayNextEpisode: true,
  keepScreenAwake: true,
  blurBottomNavigation: true,
  preferredQuality: "auto",
  reducedMotion: false,
  compactMovieCards: false,
};

export function getDefaultAppSettings(): AppSettings {
  return { ...defaultSettings };
}

export function readAppSettings(): AppSettings {
  if (typeof window === "undefined") return getDefaultAppSettings();
  try {
    const stored = JSON.parse(window.localStorage.getItem(settingsStorageKey) || "null") as Partial<AppSettings> | null;
    if (!stored || typeof stored !== "object") return getDefaultAppSettings();
    const settings = {
      defaultSource: isApiSource(stored.defaultSource) ? stored.defaultSource : defaultSettings.defaultSource,
      askBeforeResume: booleanValue(stored.askBeforeResume, defaultSettings.askBeforeResume),
      autoPlayNextEpisode: booleanValue(stored.autoPlayNextEpisode, defaultSettings.autoPlayNextEpisode),
      keepScreenAwake: booleanValue(stored.keepScreenAwake, defaultSettings.keepScreenAwake),
      blurBottomNavigation: booleanValue(stored.blurBottomNavigation, defaultSettings.blurBottomNavigation),
      preferredQuality: isPreferredQuality(stored.preferredQuality) ? stored.preferredQuality : defaultSettings.preferredQuality,
      reducedMotion: booleanValue(stored.reducedMotion, defaultSettings.reducedMotion),
      compactMovieCards: booleanValue(stored.compactMovieCards, defaultSettings.compactMovieCards),
    };
    writeDefaultSourceCookie(settings.defaultSource);
    return settings;
  } catch {
    return getDefaultAppSettings();
  }
}

export function saveAppSettings(settings: AppSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(settingsStorageKey, JSON.stringify(settings));
    writeDefaultSourceCookie(settings.defaultSource);
    window.dispatchEvent(new CustomEvent("homeflix:settings-changed"));
  } catch {
    // Local storage can be unavailable in private browsing or blocked contexts.
  }
}

export function sourceFromCookie(value: unknown): ApiSource {
  return isApiSource(value) ? value : defaultSettings.defaultSource;
}

function writeDefaultSourceCookie(source: ApiSource) {
  if (typeof document === "undefined") return;
  document.cookie = `${defaultSourceCookieKey}=${encodeURIComponent(source)}; path=/; max-age=31536000; samesite=lax`;
}

function booleanValue(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function isApiSource(value: unknown): value is ApiSource {
  return value === "nguonc" || value === "ophim" || value === "kkphim";
}

function isPreferredQuality(value: unknown): value is PreferredQuality {
  return value === "auto" || value === "4k" || value === "fullhd" || value === "hd";
}
