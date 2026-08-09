import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const updated = new Date();
  return ["/", "/explore", "/search", "/iptv"].map((path) => ({ url: `${baseUrl}${path}`, lastModified: updated, changeFrequency: path === "/" ? "daily" : "weekly", priority: path === "/" ? 1 : 0.6 }));
}
