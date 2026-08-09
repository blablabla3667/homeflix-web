const blockedHosts = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1"]);

export function isAllowedPublicUrl(url: URL): boolean {
  const hostname = url.hostname.toLowerCase();
  return (url.protocol === "http:" || url.protocol === "https:")
    && !url.username
    && !url.password
    && !blockedHosts.has(hostname)
    && !hostname.endsWith(".local")
    && !isPrivateIpv4(hostname);
}

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [first, second] = parts;
  return first === 10
    || first === 127
    || (first === 172 && second >= 16 && second <= 31)
    || (first === 192 && second === 168)
    || (first === 169 && second === 254);
}
