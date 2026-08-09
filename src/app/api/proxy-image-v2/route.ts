import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const allowedHosts = ["phimimg.com", "img.ophim.live", "img.ophimimg.com", "ophim1.com"];

export async function GET(request: NextRequest) {
  const imageUrl = request.nextUrl.searchParams.get("url");
  if (!imageUrl) return new NextResponse("Missing url parameter", { status: 400 });

  let targetUrl: URL;
  try {
    targetUrl = new URL(imageUrl);
  } catch {
    return new NextResponse("Invalid image URL", { status: 400 });
  }

  const hostname = targetUrl.hostname.toLowerCase();
  if (targetUrl.protocol !== "https:" || !allowedHosts.some((host) => hostname === host || hostname.endsWith(`.${host}`))) {
    return new NextResponse("Image host is not allowed", { status: 403 });
  }

  try {
    const response = await fetch(targetUrl.toString(), {
      cache: "no-store",
      headers: {
        Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
        Referer: targetUrl.origin,
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
      },
    });

    if (!response.ok) {
      return NextResponse.redirect(targetUrl.toString(), {
        status: 307,
        headers: {
          "Cache-Control": "private, no-store",
          "Netlify-CDN-Cache-Control": "no-store",
        },
      });
    }

    const body = await response.arrayBuffer();
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": response.headers.get("content-type") || "image/jpeg",
        "Cache-Control": "private, max-age=3600",
        "Netlify-CDN-Cache-Control": "no-store",
        Vary: "Accept-Encoding",
      },
    });
  } catch (error) {
    console.error("[ImageProxyV2 Error]:", error);
    return NextResponse.redirect(targetUrl.toString(), {
      status: 307,
      headers: {
        "Cache-Control": "private, no-store",
        "Netlify-CDN-Cache-Control": "no-store",
      },
    });
  }
}
