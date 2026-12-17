import { NextResponse } from "next/server";
import { accessCookieName, createAccessCookieValue, getAccessCode, isAccessGateConfigured } from "@/lib/access-gate";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const redirectUrl = new URL("/access", request.url);
  if (!isAccessGateConfigured()) {
    redirectUrl.searchParams.set("error", "config");
    return NextResponse.redirect(redirectUrl, 303);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    redirectUrl.searchParams.set("error", "invalid");
    return NextResponse.redirect(redirectUrl, 303);
  }

  const submittedCode = String(formData.get("passcode") || "").trim();
  if (!submittedCode || submittedCode !== getAccessCode()) {
    redirectUrl.searchParams.set("error", "invalid");
    return NextResponse.redirect(redirectUrl, 303);
  }

  const response = NextResponse.redirect(new URL("/admin", request.url), 303);
  response.cookies.set({
    name: accessCookieName,
    value: await createAccessCookieValue(submittedCode),
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
