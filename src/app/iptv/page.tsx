import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { IptvPlaylistsPage } from "@/features/iptv/iptv-playlists-page";

export const metadata: Metadata = { title: "Live TV" };

export default function IptvPage() {
  return <div className="app-shell"><SiteHeader /><IptvPlaylistsPage /></div>;
}
