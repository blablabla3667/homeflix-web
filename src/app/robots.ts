import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return { rules: { userAgent: "*", allow: ["/", "/movie/", "/explore", "/search", "/iptv"], disallow: ["/api/", "/profile", "/settings", "/admin", "/watch/", "/tv/"] }, sitemap: `${baseUrl}/sitemap.xml` };
}
