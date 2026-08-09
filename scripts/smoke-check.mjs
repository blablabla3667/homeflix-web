const baseUrl = process.env.HOMEFLIX_BASE_URL || "http://localhost:3005";

const publicRoutes = [
  "/",
  "/explore",
  "/search?q=demo",
  "/iptv",
  "/tv/login",
  "/tv/activate",
  "/manifest.webmanifest",
  "/robots.txt",
  "/sitemap.xml",
];

for (const route of publicRoutes) {
  const response = await fetch(`${baseUrl}${route}`);
  if (!response.ok) throw new Error(`${route} returned HTTP ${response.status}`);
}

const invalidToken = await fetch(`${baseUrl}/api/proxy/hls?token=invalid`);
if (invalidToken.status !== 401) throw new Error(`Invalid playback token returned HTTP ${invalidToken.status}`);

const privateIptv = await fetch(`${baseUrl}/api/iptv/stream`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ url: "http://127.0.0.1/private.m3u8" }),
});
if (privateIptv.status !== 400) throw new Error(`Private IPTV URL returned HTTP ${privateIptv.status}`);

console.log(`HomeFlix smoke passed: ${publicRoutes.length} public routes + proxy/IPTV guards`);
