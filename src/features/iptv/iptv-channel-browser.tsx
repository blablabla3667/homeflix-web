"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { ArrowClockwise, ArrowLeft, CaretLeft, CaretRight, CircleNotch, MagnifyingGlass, Television, WarningCircle } from "@phosphor-icons/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { HlsPlayer } from "@/features/player/hls-player";
import type { StreamResolveResult } from "@/features/player/stream-resolver";
import type { IptvChannel } from "@/services/iptv/playlist-parser";
import { readIptvPlaylists, readLastIptvChannel, saveLastIptvChannel, updateIptvPlaylist } from "@/services/iptv/playlist-storage";
import type { IptvPlaylist } from "@/services/iptv/types";

export function IptvChannelBrowser({ playlistId }: { playlistId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [playlist, setPlaylist] = useState<IptvPlaylist | null>(null);
  const [playlistReady, setPlaylistReady] = useState(false);
  const [channels, setChannels] = useState<IptvChannel[]>([]);
  const [rememberedChannelId, setRememberedChannelId] = useState("");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("Tất cả");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const urlSelectedId = searchParams.get("channel") || "";
  const selectedId = urlSelectedId || rememberedChannelId;
  const playlistUrl = playlist?.url;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPlaylist(readIptvPlaylists().find((item) => item.id === playlistId) || null);
      setRememberedChannelId(readLastIptvChannel(playlistId));
      setPlaylistReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [playlistId]);

  useEffect(() => {
    if (!playlistUrl) return;
    let active = true;
    const controller = new AbortController();
    const setupTimer = window.setTimeout(() => {
      if (active) {
        setLoading(true);
        setError("");
      }
    }, 0);
    void fetch(`/api/iptv/playlist?url=${encodeURIComponent(playlistUrl)}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json() as { channels?: IptvChannel[]; count?: number; error?: string };
        if (!response.ok || !Array.isArray(payload.channels)) throw new Error(payload.error || "Không thể đọc playlist IPTV.");
        return payload;
      })
      .then((payload) => {
        if (!active) return;
        setChannels(payload.channels || []);
      })
      .catch((reason: unknown) => {
        if (active && !(reason instanceof DOMException && reason.name === "AbortError")) setError(reason instanceof Error ? reason.message : "Không thể đọc playlist IPTV.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(setupTimer);
    };
  }, [playlistUrl, reload]);

  useEffect(() => {
    if (!playlist || loading || error || playlist.channelCount === channels.length) return;
    const updated = { ...playlist, channelCount: channels.length };
    updateIptvPlaylist(updated);
  }, [channels.length, error, loading, playlist]);

  const groups = useMemo(() => ["Tất cả", ...new Set(channels.map((channel) => channel.group || "Khác"))], [channels]);
  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>([["Tất cả", channels.length]]);
    channels.forEach((channel) => counts.set(channel.group || "Khác", (counts.get(channel.group || "Khác") || 0) + 1));
    return counts;
  }, [channels]);
  const filteredChannels = useMemo(() => channels.filter((channel) => {
    const matchesGroup = group === "Tất cả" || (channel.group || "Khác") === group;
    const haystack = `${channel.name} ${channel.tvgId || ""} ${channel.group}`.toLowerCase();
    return matchesGroup && (!query.trim() || haystack.includes(query.trim().toLowerCase()));
  }), [channels, group, query]);
  const selected = channels.find((channel) => channel.id === selectedId) || filteredChannels[0] || channels[0];
  const selectedIndex = selected ? channels.findIndex((channel) => channel.id === selected.id) : -1;
  const selectedCapability = selected ? describeChannelStream(selected) : null;

  useEffect(() => {
    if (!selected || urlSelectedId === selected.id) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("channel", selected.id);
    saveLastIptvChannel(playlistId, selected.id);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [pathname, playlistId, router, searchParams, selected, urlSelectedId]);

  useEffect(() => {
    if (!playlist) return;
    const contentTitle = selected?.name ? `${selected.name} · Đang trực tiếp` : playlist.name;
    document.title = `${contentTitle} | HomeFlix`;
  }, [playlist, selected?.name]);

  function selectChannel(channel: IptvChannel) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("channel", channel.id);
    saveLastIptvChannel(playlistId, channel.id);
    setRememberedChannelId(channel.id);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function switchChannel(direction: -1 | 1) {
    if (selectedIndex < 0 || channels.length < 2) return;
    const nextIndex = (selectedIndex + direction + channels.length) % channels.length;
    selectChannel(channels[nextIndex]);
  }

  if (!playlistReady) return <main className="hf-iptv-page page-container"><div className="hf-iptv-empty" role="status"><CircleNotch size={25} className="animate-spin" /><strong>Đang mở playlist</strong><span>Đang đọc dữ liệu đã lưu trên thiết bị.</span></div></main>;
  if (!playlist) return <main className="hf-iptv-page page-container"><Link href="/iptv" className="detail-back"><ArrowLeft size={15} /> Về IPTV</Link><div className="hf-iptv-empty"><WarningCircle size={27} /><strong>Không tìm thấy playlist</strong><span>Playlist này có thể đã bị xoá khỏi thiết bị.</span></div></main>;

  return <main className="hf-iptv-browser page-container">
    <div className="hf-iptv-browser__topline"><Link href="/iptv" className="detail-back"><ArrowLeft size={15} /> Playlist IPTV</Link><button type="button" className="hf-button hf-button--quiet" onClick={() => setReload((value) => value + 1)} disabled={loading}><ArrowClockwise size={15} /> {loading ? "Đang tải" : "Tải lại"}</button></div>
    <div className="hf-iptv-browser__heading"><div><p className="hf-kicker"><span className="hf-kicker__dot" /> Live / {playlist.name}</p><h1>{playlist.name}</h1><p>Chọn kênh ở bên dưới player. HomeFlix nhớ kênh gần nhất và chuyển nhanh giữa các luồng tương thích.</p></div><span className="hf-iptv-live-badge"><i /> {channels.length} kênh</span></div>
    <div className="hf-iptv-browser__layout">
      <section className="hf-iptv-live-stage" aria-label="Trình phát IPTV">
        <div className="hf-iptv-live-stage__header"><span>{selected?.name || "Chưa chọn kênh"}</span><small className={selectedCapability && !selectedCapability.supported ? "hf-iptv-live-stage__status--unsupported" : ""}>{selected ? (selectedCapability?.supported ? "ĐANG TRỰC TIẾP" : "KHÔNG HỖ TRỢ") : "LIVE"}</small></div>
        {selected ? <IptvLivePlayer channel={selected} playlistName={playlist.name} /> : <div className="hf-iptv-player-empty"><Television size={32} /><strong>Chọn kênh để bắt đầu</strong><span>Danh sách kênh nằm bên dưới.</span></div>}
        {selected ? <div className="hf-iptv-now-playing"><div><small>Đang chọn</small><strong>{selected.name}</strong><span>{selected.group || "Khác"} · {selectedCapability?.label}</span></div><div className="hf-iptv-channel-nav" aria-label="Chuyển kênh"><button type="button" onClick={() => switchChannel(-1)} disabled={channels.length < 2} aria-label="Kênh trước"><CaretLeft size={18} weight="bold" /></button><span>{selectedIndex + 1} / {channels.length}</span><button type="button" onClick={() => switchChannel(1)} disabled={channels.length < 2} aria-label="Kênh sau"><CaretRight size={18} weight="bold" /></button></div></div> : null}
      </section>
      <section className="hf-iptv-channel-panel" aria-labelledby="iptv-channel-title">
        <div className="hf-iptv-channel-panel__heading"><div><p className="hf-rail__eyebrow">Channel guide</p><h2 id="iptv-channel-title">Chọn kênh phát</h2></div><span>{filteredChannels.length}</span></div>
        <label className="hf-iptv-search"><MagnifyingGlass size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tên, nhóm hoặc mã kênh..." aria-label="Tìm kênh IPTV" /></label>
        <div className="hf-iptv-groups" role="tablist" aria-label="Nhóm kênh">{groups.map((item) => <button key={item} type="button" role="tab" aria-selected={group === item} className={group === item ? "hf-iptv-group hf-iptv-group--active" : "hf-iptv-group"} onClick={() => setGroup(item)}><span>{item}</span><small>{groupCounts.get(item) || 0}</small></button>)}</div>
        <div className="hf-iptv-channel-list">{loading ? <div className="hf-iptv-loading"><CircleNotch size={22} className="animate-spin" /><span>Đang tải playlist...</span></div> : error ? <div className="hf-iptv-list-state"><WarningCircle size={21} /><span>{error}</span><button type="button" onClick={() => setReload((value) => value + 1)}>Thử lại</button></div> : filteredChannels.length ? filteredChannels.map((channel) => {
          const capability = describeChannelStream(channel);
          return <button key={channel.id} type="button" aria-current={channel.id === selected?.id ? "true" : undefined} className={`${channel.id === selected?.id ? "hf-iptv-channel hf-iptv-channel--active" : "hf-iptv-channel"}${capability.supported ? "" : " hf-iptv-channel--unsupported"}`} onClick={() => selectChannel(channel)}><ChannelLogo channel={channel} /><span><strong>{channel.name}</strong><small>{channel.group || "Khác"}</small><em>{capability.label}{capability.supported ? "" : " · Chưa hỗ trợ"}</em></span></button>;
        }) : <div className="hf-iptv-list-state"><MagnifyingGlass size={21} /><span>Không có kênh phù hợp.</span></div>}</div>
      </section>
    </div>
  </main>;
}

function IptvLivePlayer({ channel, playlistName }: { channel: IptvChannel; playlistName: string }) {
  const [stream, setStream] = useState<StreamResolveResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const capability = describeChannelStream(channel);
    const setupTimer = window.setTimeout(() => {
      if (!active) return;
      setStream(null);
      setError("");
      setLoading(capability.supported);
    }, 0);
    if (!capability.supported) {
      const unsupportedTimer = window.setTimeout(() => {
        if (active) setError(capability.reason || "Luồng này chưa được hỗ trợ trên trình duyệt.");
      }, 0);
      return () => {
        active = false;
        window.clearTimeout(setupTimer);
        window.clearTimeout(unsupportedTimer);
      };
    }
    void fetch("/api/iptv/stream", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: channel.url, type: channel.manifestType === "mp4" ? "mp4" : "hls", headers: channel.headers }), cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json() as { type?: "hls" | "mp4"; token?: string; host?: string; expiresAt?: number; error?: string };
        if (!response.ok || !payload.token || !payload.type) throw new Error(payload.error || "Không thể chuẩn bị luồng IPTV.");
        return payload;
      })
      .then((payload) => {
        if (!active) return;
        setStream({ type: payload.type!, token: payload.token!, ...(payload.host ? { host: payload.host } : {}), ...(payload.expiresAt ? { expiresAt: payload.expiresAt } : {}) });
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Không thể chuẩn bị luồng IPTV.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      window.clearTimeout(setupTimer);
    };
  }, [channel, retry]);

  if (loading) return <div className="hf-iptv-player-empty"><CircleNotch size={30} className="animate-spin" /><strong>Đang kết nối {channel.name}</strong><span>Đang chuẩn bị direct stream từ {playlistName}.</span></div>;
  if (error) return <div className="hf-iptv-player-empty hf-iptv-player-empty--error"><WarningCircle size={30} /><strong>Không thể phát kênh này</strong><span>{error}</span>{describeChannelStream(channel).supported ? <button type="button" className="hf-button hf-button--quiet" onClick={() => setRetry((value) => value + 1)}><ArrowClockwise size={15} /> Thử phát lại</button> : null}</div>;
  if (!stream) return <div className="hf-iptv-player-empty"><Television size={30} /><strong>Chưa có luồng phát</strong></div>;
  return <HlsPlayer stream={stream} title={channel.name} posterUrl={channel.logo} isLive />;
}

function ChannelLogo({ channel }: { channel: IptvChannel }) {
  const [failed, setFailed] = useState(false);
  return <span className="hf-iptv-channel__logo">{channel.logo && !failed ? <Image src={channel.logo} alt="" width={44} height={44} unoptimized onError={() => setFailed(true)} /> : <Television size={19} />}</span>;
}

function describeChannelStream(channel: IptvChannel) {
  const labels: Record<IptvChannel["manifestType"], string> = { hls: "HLS", mp4: "MP4", dash: "DASH", rtsp: "RTSP", live: "LIVE" };
  const protectedStream = Boolean(channel.drmType || channel.licenseUrl || channel.clearKey);
  const browserUnsupported = channel.manifestType === "dash" || channel.manifestType === "rtsp" || protectedStream;
  const reason = protectedStream
    ? "Luồng DRM chưa được bật trên browser player."
    : browserUnsupported
      ? `${channel.manifestType.toUpperCase()} chưa được bật trên browser player.`
      : "";
  return { label: `${labels[channel.manifestType]}${protectedStream ? " · DRM" : ""}`, supported: !browserUnsupported, reason };
}
