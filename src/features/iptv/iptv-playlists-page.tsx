"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle, CircleNotch, LinkSimple, Plus, Television, Trash, WarningCircle } from "@phosphor-icons/react";
import { addIptvPlaylist, readIptvPlaylists, removeIptvPlaylist } from "@/services/iptv/playlist-storage";
import type { IptvPlaylist } from "@/services/iptv/types";

export function IptvPlaylistsPage() {
  const [playlists, setPlaylists] = useState<IptvPlaylist[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const load = () => { setPlaylists(readIptvPlaylists()); setLoaded(true); };
    load();
    window.addEventListener("homeflix:iptv-playlists-changed", load);
    return () => window.removeEventListener("homeflix:iptv-playlists-changed", load);
  }, []);

  async function addPlaylist(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedUrl = url.trim();
    if (!trimmedName || !/^https?:\/\//iu.test(trimmedUrl)) {
      setStatus({ tone: "error", message: "Nhập tên và URL http/https hợp lệ." });
      return;
    }
    setChecking(true);
    setStatus(null);
    try {
      const response = await fetch(`/api/iptv/playlist?url=${encodeURIComponent(trimmedUrl)}`, { cache: "no-store" });
      const payload = await response.json() as { count?: number; error?: string };
      if (!response.ok) throw new Error(payload.error || "Không thể kiểm tra playlist.");
      addIptvPlaylist(trimmedName, trimmedUrl, payload.count || 0);
      setName("");
      setUrl("");
      setStatus({ tone: "success", message: `Đã kiểm tra và lưu ${payload.count || 0} kênh.` });
    } catch (error) {
      setStatus({ tone: "error", message: error instanceof Error ? error.message : "Không thể đọc playlist IPTV." });
    } finally {
      setChecking(false);
    }
  }

  function deletePlaylist(playlist: IptvPlaylist) {
    if (playlist.builtIn) return;
    if (!window.confirm(`Xoá playlist “${playlist.name}”?`)) return;
    removeIptvPlaylist(playlist.id);
  }

  return <main className="hf-iptv-page page-container">
    <section className="hf-iptv-hero">
      <div className="hf-iptv-hero__copy">
        <p className="hf-kicker"><span className="hf-kicker__dot" /> Live / IPTV</p>
        <h1>Đưa kênh yêu thích vào cùng một màn hình.</h1>
        <p>Thêm playlist M3U, M3U8 hoặc JSON. HomeFlix sẽ gom nhóm kênh, tìm kiếm nhanh và phát HLS bằng player riêng.</p>
      </div>
      <div className="hf-iptv-hero__signal" aria-hidden="true"><Television size={34} weight="duotone" /><span>DIRECT<br />HLS</span></div>
    </section>

    <section className="hf-iptv-add" aria-labelledby="iptv-add-title">
      <div className="hf-iptv-section-heading"><div><p className="hf-rail__eyebrow">Playlist cá nhân</p><h2 id="iptv-add-title">Thêm nguồn phát</h2></div><span className="hf-iptv-section-heading__hint">Lưu trên thiết bị này</span></div>
      <form className="hf-iptv-add__form" onSubmit={addPlaylist}>
        <label><span>Tên playlist</span><div><Television size={17} /><input value={name} onChange={(event) => setName(event.target.value)} placeholder="TV Việt Nam, Thể thao..." /></div></label>
        <label className="hf-iptv-add__url"><span>URL M3U / M3U8 / JSON</span><div><LinkSimple size={17} /><input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/playlist.m3u" inputMode="url" /></div></label>
        <button className="hf-button hf-button--primary" type="submit" disabled={checking}>{checking ? <CircleNotch size={16} className="animate-spin" /> : <Plus size={16} weight="bold" />} {checking ? "Đang kiểm tra" : "Kiểm tra và lưu"}</button>
      </form>
      {status ? <p className={`hf-iptv-notice hf-iptv-notice--${status.tone}`} role="status">{status.tone === "success" ? <CheckCircle size={16} /> : <WarningCircle size={16} />} {status.message}</p> : null}
    </section>

    <section className="hf-iptv-playlists" aria-labelledby="iptv-list-title">
      <div className="hf-iptv-section-heading"><div><p className="hf-rail__eyebrow">Thư viện live</p><h2 id="iptv-list-title">Playlist của bạn</h2></div><span className="hf-iptv-section-heading__hint">{loaded ? `${playlists.length} playlist` : "Đang tải"}</span></div>
      {loaded && playlists.length ? <div className="hf-iptv-playlist-grid">{playlists.map((playlist) => <article key={playlist.id} className="hf-iptv-playlist-card"><Link href={`/iptv/${encodeURIComponent(playlist.id)}`} className="hf-iptv-playlist-card__main"><span className="hf-iptv-playlist-card__icon"><Television size={23} weight="duotone" /></span><span className="hf-iptv-playlist-card__copy"><strong>{playlist.name}</strong><small>{playlist.channelCount ? `${playlist.channelCount} kênh` : "Chưa tải playlist"} · {playlist.builtIn ? "Mặc định" : "Thiết bị này"}</small></span><ArrowRight size={18} /></Link>{playlist.builtIn ? null : <button type="button" className="hf-iptv-playlist-card__remove" aria-label={`Xoá ${playlist.name}`} onClick={() => deletePlaylist(playlist)}><Trash size={17} /></button>}</article>)}</div> : <div className="hf-iptv-empty"><Television size={26} /><strong>Chưa có playlist</strong><span>Thêm một URL ở phía trên để bắt đầu xem live.</span></div>}
    </section>
  </main>;
}
