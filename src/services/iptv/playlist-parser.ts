export type IptvManifestType = "hls" | "mp4" | "dash" | "rtsp" | "live";

export type IptvHeaders = Partial<Record<"User-Agent" | "Referer" | "Origin", string>>;

export interface IptvChannel {
  id: string;
  name: string;
  url: string;
  logo?: string;
  group: string;
  tvgId?: string;
  headers: IptvHeaders;
  manifestType: IptvManifestType;
  drmType?: string;
  licenseUrl?: string;
  clearKey?: string;
}

export function parseIptvText(text: string, baseUrl?: string): IptvChannel[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      return dedupeChannels(parseJsonChannels(JSON.parse(trimmed), "Khác", baseUrl));
    } catch {
      return [];
    }
  }
  return dedupeChannels(parseM3u(text, baseUrl));
}

export function findRemoteIptvUrls(text: string, baseUrl?: string): string[] {
  const trimmed = text.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return [];
  try {
    const urls: string[] = [];
    collectRemoteUrls(JSON.parse(trimmed), baseUrl, urls);
    return [...new Set(urls)];
  } catch {
    return [];
  }
}

function parseM3u(text: string, baseUrl?: string) {
  const channels: IptvChannel[] = [];
  let name = "";
  let logo: string | undefined;
  let group = "Khác";
  let tvgId: string | undefined;
  let manifestType: string | undefined;
  let drmType: string | undefined;
  let licenseUrl: string | undefined;
  let clearKey: string | undefined;
  let headers: IptvHeaders = {};

  const reset = () => {
    name = "";
    logo = undefined;
    group = "Khác";
    tvgId = undefined;
    manifestType = undefined;
    drmType = undefined;
    licenseUrl = undefined;
    clearKey = undefined;
    headers = {};
  };

  for (const rawLine of text.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith("#EXTINF:")) {
      reset();
      logo = attribute(line, "tvg-logo");
      tvgId = attribute(line, "tvg-id");
      group = attribute(line, "group-title") || "Khác";
      const comma = line.lastIndexOf(",");
      name = comma >= 0 ? line.slice(comma + 1).trim() : "Kênh chưa đặt tên";
      continue;
    }

    if (line.startsWith("#EXTVLCOPT:http-user-agent=")) {
      const value = decodeOption(line.slice("#EXTVLCOPT:http-user-agent=".length));
      if (value) headers["User-Agent"] = value;
      continue;
    }
    if (line.startsWith("#EXTVLCOPT:http-referrer=")) {
      const value = decodeOption(line.slice("#EXTVLCOPT:http-referrer=".length));
      if (value) headers.Referer = value;
      continue;
    }
    if (line.startsWith("#EXTVLCOPT:http-origin=")) {
      const value = decodeOption(line.slice("#EXTVLCOPT:http-origin=".length));
      if (value) headers.Origin = value;
      continue;
    }
    if (line.startsWith("#KODIPROP:")) {
      const separator = line.indexOf("=");
      if (separator > 0) {
        const key = line.slice("#KODIPROP:".length, separator).trim();
        const value = line.slice(separator + 1).trim();
        if (key === "inputstream.adaptive.manifest_type") manifestType = value;
        if (key === "inputstream.adaptive.license_type") drmType = value;
        if (key === "inputstream.adaptive.license_key") {
          const license = value.split("|")[0]?.trim() || "";
          if (/^https?:\/\//iu.test(license)) licenseUrl = license;
          else if (license) clearKey = license;
        }
      }
      continue;
    }
    if (line.startsWith("#")) continue;
    if (!name) continue;

    const url = resolveUrl(line, baseUrl);
    if (url) {
      channels.push(createIptvChannel({ name, url, logo, group, tvgId, headers, manifestType, drmType, licenseUrl, clearKey }));
    }
    reset();
  }
  return channels;
}

function parseJsonChannels(node: unknown, currentGroup: string, baseUrl?: string, channels: IptvChannel[] = []): IptvChannel[] {
  if (Array.isArray(node)) {
    node.forEach((item) => parseJsonChannels(item, currentGroup, baseUrl, channels));
    return channels;
  }
  if (!isRecord(node)) return channels;

  const hasChildren = ["categories", "stations", "groups", "channels", "items", "data"].some((key) => key in node);
  const group = stringValue(node.group_name) || stringValue(node.group) || (hasChildren ? stringValue(node.name) : "") || currentGroup;
  const name = stringValue(node.name) || stringValue(node.title) || stringValue(node.channel_name);
  const streamLinks = Array.isArray(node.stream_links) ? node.stream_links : Array.isArray(node.streams) ? node.streams : Array.isArray(node.links) ? node.links : [];
  const candidates = streamLinks.length ? streamLinks.map((item) => isRecord(item) ? item.url : item) : [node.url, node.stream_url, node.streamUrl, node.play_url];
  const urlValue = candidates.map((item) => stringValue(item)).find(Boolean);
  const url = urlValue ? resolveUrl(urlValue, baseUrl) : "";
  if (name && url) {
    const image = isRecord(node.image) ? stringValue(node.image.url) : stringValue(node.image) || stringValue(node.logo) || stringValue(node.logo_url);
    const headers: IptvHeaders = {};
    const userAgent = stringValue(node.user_agent);
    const referer = stringValue(node.referer) || stringValue(node.referrer);
    const origin = stringValue(node.origin);
    if (userAgent) headers["User-Agent"] = userAgent;
    if (referer) headers.Referer = referer;
    if (origin) headers.Origin = origin;
    channels.push(createIptvChannel({
      name,
      url,
      logo: image || undefined,
      group,
      tvgId: stringValue(node.id) || stringValue(node.tvg_id) || undefined,
      headers,
      manifestType: stringValue(node.manifest_type) || stringValue(node.type) || undefined,
      drmType: stringValue(node.drm_type) || undefined,
      licenseUrl: stringValue(node.license_url) || undefined,
      clearKey: stringValue(node.clear_key) || undefined,
    }));
  }

  Object.entries(node).forEach(([key, value]) => {
    if (key !== "remote_data") parseJsonChannels(value, group, baseUrl, channels);
  });
  return channels;
}

function collectRemoteUrls(node: unknown, baseUrl: string | undefined, urls: string[]) {
  if (Array.isArray(node)) {
    node.forEach((item) => collectRemoteUrls(item, baseUrl, urls));
    return;
  }
  if (!isRecord(node)) return;
  const remote = isRecord(node.remote_data) ? node.remote_data : null;
  if (remote && remote.enable === true) {
    const url = resolveUrl(stringValue(remote.url), baseUrl);
    if (url) urls.push(url);
  }
  Object.entries(node).forEach(([key, value]) => {
    if (key !== "remote_data") collectRemoteUrls(value, baseUrl, urls);
  });
}

export function createIptvChannel(input: Omit<IptvChannel, "id" | "manifestType"> & { manifestType?: string }): IptvChannel {
  const manifestType = detectManifestType(input.url, input.manifestType);
  return { ...input, id: hash(`${input.name}|${input.url}`), manifestType };
}

function detectManifestType(url: string, explicit?: string): IptvManifestType {
  const value = explicit?.trim().toLowerCase();
  if (value === "hls" || value === "m3u8") return "hls";
  if (value === "dash" || value === "mpd") return "dash";
  if (value === "rtsp" || value === "sdp") return "rtsp";
  if (value === "mp4") return "mp4";
  const lower = url.toLowerCase();
  if (lower.includes(".m3u8")) return "hls";
  if (lower.includes(".mpd")) return "dash";
  if (lower.startsWith("rtsp://")) return "rtsp";
  if (/\.mp4(?:$|[?#])/iu.test(lower)) return "mp4";
  return "live";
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

function attribute(line: string, key: string) {
  return line.match(new RegExp(`${key}=["']([^"']+)["']`, "iu"))?.[1]?.trim() || "";
}

function decodeOption(value: string) {
  const normalized = value.trim().replaceAll("+", " ");
  try {
    return decodeURIComponent(normalized);
  } catch {
    return normalized;
  }
}

function resolveUrl(value: string, baseUrl?: string) {
  try {
    const url = baseUrl ? new URL(value, baseUrl) : new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function stringValue(value: unknown) {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function hash(value: string) {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return `ch-${(result >>> 0).toString(36)}`;
}
