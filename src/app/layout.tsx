import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import { NavigationProgress } from "@/components/navigation-progress";
import { TelemetryListener } from "@/components/telemetry-listener";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

const bodyFont = Be_Vietnam_Pro({
  subsets: ["latin", "latin-ext", "vietnamese"],
  variable: "--font-homeflix-body",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: { default: "HomeFlix | Xem phim theo cách của bạn", template: "%s | HomeFlix" },
  description: "HomeFlix là không gian xem phim online tối giản, nhanh và riêng tư.",
  alternates: { canonical: "/" },
  icons: {
    icon: [{ url: "/homeflix-logo.png", type: "image/png", sizes: "1024x1024" }],
    apple: [{ url: "/homeflix-logo.png", type: "image/png", sizes: "1024x1024" }],
  },
  openGraph: { type: "website", siteName: "HomeFlix", title: "HomeFlix | Xem phim theo cách của bạn", description: "Không gian xem phim online tối giản, nhanh và riêng tư." },
  twitter: { card: "summary_large_image", title: "HomeFlix | Xem phim theo cách của bạn", description: "Không gian xem phim online tối giản, nhanh và riêng tư." },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi" data-scroll-behavior="smooth"><body className={bodyFont.variable}><NavigationProgress /><TelemetryListener /><PwaRegister />{children}</body></html>;
}
