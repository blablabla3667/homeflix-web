/**
 * Optimizes image URLs from external movie APIs (OPhim, NguonC, KKPhim)
 * by standardizing dimensions and proxying them cleanly to prevent hotlink/CORS issues
 * and domain blockages.
 */
export function getOptimizedImageUrl(
  url: string | undefined | null,
  options: {
    width?: number;
    height?: number;
    quality?: number;
    fallback?: string;
  } = {}
): string {
  const {
    width = 400,
    height,
    quality = 80,
    fallback = "https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?auto=format&fit=crop&w=600&q=80",
  } = options;

  if (!url || typeof url !== "string" || !url.trim() || url.trim() === "https://phim.nguonc.com" || url.trim() === "https://phim.nguonc.com/") {
    return fallback;
  }

  const cleanUrl = url.trim();

  // Return relative or local data uri as is
  if (cleanUrl.startsWith("/") || cleanUrl.startsWith("data:")) {
    return cleanUrl;
  }

  if (cleanUrl.startsWith("http://") || cleanUrl.startsWith("https://")) {
    // Keep OPhim and KKPhim images on the same-origin proxy. This avoids wsrv
    // rewriting image paths and keeps hotlink restrictions out of the browser.
    if (isMovieImageHost(cleanUrl)) {
      // Netlify can cache function responses by pathname and ignore the
      // `url` query parameter. A versioned route plus no-store prevents every
      // poster from reusing the first image requested.
      return `/api/proxy-image-v2?url=${encodeURIComponent(cleanUrl)}`;
    }

    // For other domains (e.g. NguonC), use wsrv.nl CDN proxy with WebP compression
    const params = new URLSearchParams({
      url: cleanUrl,
      w: width.toString(),
      q: quality.toString(),
      output: "webp",
    });

    if (height) {
      params.append("h", height.toString());
      params.append("fit", "cover");
    }

    return `https://wsrv.nl/?${params.toString()}`;
  }

  return cleanUrl;
}

function isMovieImageHost(value: string): boolean {
  try {
    const hostname = new URL(value).hostname.toLowerCase();
    return ["phimimg.com", "img.ophim.live", "img.ophimimg.com", "ophim1.com"].some(
      (host) => hostname === host || hostname.endsWith(`.${host}`),
    );
  } catch {
    return false;
  }
}
