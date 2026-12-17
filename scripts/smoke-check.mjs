const baseUrl = process.env.HOMEFLIX_BASE_URL || "http://localhost:3005";

const publicRoutes = [
  "/",
  "/tv/login",
  "/tv/activate",
  "/tv-auth",
  "/login",
  "/register",
  "/forgot-password",
  "/access",
  "/robots.txt",
  "/sitemap.xml",
];

for (const route of publicRoutes) {
  const response = await fetch(`${baseUrl}${route}`);
  if (!response.ok) throw new Error(`${route} returned HTTP ${response.status}`);
}

const removedRoutes = [
  "/explore",
  "/search?q=demo",
  "/iptv",
  "/profile",
  "/settings",
  "/api/proxy/hls?token=invalid",
];

for (const route of removedRoutes) {
  const response = await fetch(`${baseUrl}${route}`);
  if (response.status !== 404) throw new Error(`Removed route ${route} returned HTTP ${response.status}`);
}

const unauthenticatedAdmin = await fetch(`${baseUrl}/admin`, { redirect: "manual" });
if (unauthenticatedAdmin.status !== 404 && unauthenticatedAdmin.status !== 200) {
  throw new Error(`/admin returned unexpected HTTP ${unauthenticatedAdmin.status}`);
}

console.log(`HomeFlix smoke passed: ${publicRoutes.length} active routes + ${removedRoutes.length} removed routes verified`);
