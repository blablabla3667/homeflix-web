import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import { NavigationProgress } from "@/components/navigation-progress";
import { TelemetryListener } from "@/components/telemetry-listener";
import "./globals.css";

const bodyFont = Be_Vietnam_Pro({
  subsets: ["latin", "latin-ext", "vietnamese"],
  variable: "--font-homeflix-body",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: { default: "HomeFlix | Cổng xác thực TV & Quản trị", template: "%s | HomeFlix" },
  description: "Cổng kích hoạt thiết bị TV, xác thực tài khoản và điều hành hệ thống HomeFlix.",
  alternates: { canonical: "/" },
  icons: {
    icon: [{ url: "/homeflix-logo.png", type: "image/png", sizes: "1024x1024" }],
    apple: [{ url: "/homeflix-logo.png", type: "image/png", sizes: "1024x1024" }],
  },
  openGraph: {
    type: "website",
    siteName: "HomeFlix",
    title: "HomeFlix | Cổng xác thực TV & Quản trị",
    description: "Kích hoạt TV nhanh bằng mã QR hoặc mã thiết bị 6 ký tự.",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" data-scroll-behavior="smooth">
      <body className={bodyFont.variable}>
        <a href="#main-content" className="hf-skip-link">Bỏ qua điều hướng</a>
        <NavigationProgress />
        <TelemetryListener />
        {children}
      </body>
    </html>
  );
}
