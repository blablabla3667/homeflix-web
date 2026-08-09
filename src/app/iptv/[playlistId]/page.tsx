import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { IptvChannelBrowser } from "@/features/iptv/iptv-channel-browser";
import { defaultIptvPlaylist } from "@/services/iptv/playlist-storage";

export async function generateMetadata({ params }: { params: Promise<{ playlistId: string }> }): Promise<Metadata> {
  const { playlistId } = await params;
  const decodedId = decodeURIComponent(playlistId);
  return { title: decodedId === defaultIptvPlaylist.id ? `${defaultIptvPlaylist.name} · IPTV` : `IPTV · ${decodedId}` };
}

export default async function IptvPlaylistPage({ params }: { params: Promise<{ playlistId: string }> }) {
  const { playlistId } = await params;
  return <div className="app-shell"><SiteHeader /><Suspense fallback={<main className="hf-iptv-page page-container" aria-busy="true" />}><IptvChannelBrowser playlistId={decodeURIComponent(playlistId)} /></Suspense></div>;
}
