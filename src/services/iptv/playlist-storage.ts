import type { IptvPlaylist } from "@/services/iptv/types";

const storageKey = "homeflix:iptv-playlists:v1";
const lastChannelStorageKey = "homeflix:iptv-last-channel:v1";

export const defaultIptvPlaylist: IptvPlaylist = {
  id: "vietanh_tv",
  name: "VietAnh TV",
  url: "https://tv.vietanhtv.top/tv/",
  addedAt: new Date(0).toISOString(),
  channelCount: 0,
  builtIn: true,
};

export function readIptvPlaylists(): IptvPlaylist[] {
  if (typeof window === "undefined") return [defaultIptvPlaylist];
  try {
    const value = JSON.parse(window.localStorage.getItem(storageKey) || "[]") as unknown;
    const stored = Array.isArray(value) ? value.map(parsePlaylist).filter((item): item is IptvPlaylist => Boolean(item)) : [];
    return stored.some((item) => item.id === defaultIptvPlaylist.id) ? stored : [defaultIptvPlaylist, ...stored];
  } catch {
    return [defaultIptvPlaylist];
  }
}

export function saveIptvPlaylists(playlists: IptvPlaylist[]) {
  if (typeof window === "undefined") return;
  const normalized = playlists.filter((playlist) => !playlist.builtIn || playlist.id === defaultIptvPlaylist.id);
  window.localStorage.setItem(storageKey, JSON.stringify(normalized));
  window.dispatchEvent(new CustomEvent("homeflix:iptv-playlists-changed"));
}

export function addIptvPlaylist(name: string, url: string, channelCount: number) {
  const playlist: IptvPlaylist = {
    id: `iptv-${Date.now().toString(36)}`,
    name: name.trim(),
    url: url.trim(),
    addedAt: new Date().toISOString(),
    channelCount,
  };
  saveIptvPlaylists([...readIptvPlaylists(), playlist]);
  return playlist;
}

export function updateIptvPlaylist(playlist: IptvPlaylist) {
  saveIptvPlaylists(readIptvPlaylists().map((item) => item.id === playlist.id ? playlist : item));
}

export function removeIptvPlaylist(id: string) {
  const playlist = readIptvPlaylists().find((item) => item.id === id);
  if (playlist?.builtIn) return;
  saveIptvPlaylists(readIptvPlaylists().filter((item) => item.id !== id));
  saveLastIptvChannel(id, "");
}

export function readLastIptvChannel(playlistId: string) {
  if (typeof window === "undefined") return "";
  try {
    const value = JSON.parse(window.localStorage.getItem(lastChannelStorageKey) || "{}") as unknown;
    if (!value || typeof value !== "object") return "";
    const channelId = (value as Record<string, unknown>)[playlistId];
    return typeof channelId === "string" ? channelId : "";
  } catch {
    return "";
  }
}

export function saveLastIptvChannel(playlistId: string, channelId: string) {
  if (typeof window === "undefined") return;
  let value: Record<string, string> = {};
  try {
    const stored = JSON.parse(window.localStorage.getItem(lastChannelStorageKey) || "{}") as unknown;
    if (stored && typeof stored === "object") value = Object.fromEntries(Object.entries(stored).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  } catch {
    value = {};
  }
  if (channelId) value[playlistId] = channelId;
  else delete value[playlistId];
  window.localStorage.setItem(lastChannelStorageKey, JSON.stringify(value));
}

function parsePlaylist(value: unknown): IptvPlaylist | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<IptvPlaylist>;
  if (typeof item.id !== "string" || typeof item.name !== "string" || typeof item.url !== "string") return null;
  return {
    id: item.id,
    name: item.name,
    url: item.url,
    addedAt: typeof item.addedAt === "string" ? item.addedAt : new Date().toISOString(),
    channelCount: typeof item.channelCount === "number" ? item.channelCount : 0,
    ...(item.builtIn ? { builtIn: true } : {}),
  };
}
