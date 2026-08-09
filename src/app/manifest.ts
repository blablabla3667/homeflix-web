import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HomeFlix",
    short_name: "HomeFlix",
    description: "Xem phim trực tiếp theo cách của bạn.",
    start_url: "/",
    display: "standalone",
    background_color: "#08090b",
    theme_color: "#08090b",
    lang: "vi",
    icons: [
      { src: "/homeflix-logo.png", sizes: "1024x1024", type: "image/png", purpose: "any" },
      { src: "/homeflix-logo.png", sizes: "1024x1024", type: "image/png", purpose: "maskable" },
    ],
  };
}
