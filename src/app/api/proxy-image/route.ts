import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const imageUrl = request.nextUrl.searchParams.get("url");

  if (!imageUrl || typeof imageUrl !== "string") {
    return new NextResponse("Missing url parameter", { status: 400 });
  }

  try {
    const targetUrl = new URL(imageUrl);
    
    // Fetch external image with proper headers to bypass potential hotlink restrictions
    const response = await fetch(targetUrl.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
        "Referer": targetUrl.origin,
      },
      next: { revalidate: 86400 * 7 }, // Cache in Next.js Data Cache for 7 days
    });

    if (!response.ok) {
      // Fallback: redirect directly to target URL if proxy fetch is not OK
      return NextResponse.redirect(imageUrl);
    }

    const contentType = response.headers.get("content-type") || "image/jpeg";
    const arrayBuffer = await response.arrayBuffer();

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("[ImageProxy Error]:", error);
    return NextResponse.redirect(imageUrl);
  }
}
