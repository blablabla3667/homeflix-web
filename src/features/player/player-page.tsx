"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CircleNotch, Lightbulb, Play, Television, WarningCircle, X } from "@phosphor-icons/react";
import { SiteHeader } from "@/components/site-header";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { HlsPlayer } from "@/features/player/hls-player";
import type { StreamResolveResult } from "@/features/player/stream-resolver";
import { migrateGuestProgress, getLocalProgress, saveLocalProgress } from "@/services/history/history-storage";
import { hydrateHistory, startSyncCoordinator, syncWatchProgress } from "@/services/sync/sync-coordinator";
import { reportClientError } from "@/services/telemetry/error-telemetry";
import { getDefaultAppSettings, readAppSettings, type AppSettings } from "@/services/settings/settings-storage";
import type { EpisodeItem, MovieDetail } from "@/sources/types";

interface EpisodeChoice { key: string; serverName: string; episode: EpisodeItem; }

export function PlayerPage({ movie, initialEpisode }: { movie: MovieDetail; initialEpisode?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const choices = useMemo<EpisodeChoice[]>(() => movie.episodes.flatMap((server) => server.episodes.map((episode) => ({ key: `${server.name}:${episode.slug || episode.name}`, serverName: server.name, episode }))), [movie.episodes]);
  const firstChoice = choices.find((choice) => isSameEpisodeName(choice.episode.name, initialEpisode)) || choices[0];
  const [selectedKey, setSelectedKey] = useState(firstChoice?.key || "");
  const selected = choices.find((choice) => choice.key === selectedKey) || firstChoice;
  const [stream, setStream] = useState<StreamResolveResult | null>(null);
  const [streamKey, setStreamKey] = useState(firstChoice?.key || "");
  const [resolvingStream, setResolvingStream] = useState(false);
  const activeStream = streamKey === selected?.key ? stream : null;
  const selectedEpisodeKey = selected?.key || "";
  const selectedEpisodeName = selected?.episode.name || "";
  const selectedServerName = selected?.serverName || "";
  const selectedDirectUrl = selected?.episode.m3u8Url?.trim() || "";
  const selectedEmbedUrl = selected?.episode.embedUrl?.trim() || "";
  const selectedIndex = selected ? choices.findIndex((choice) => choice.key === selected.key) : -1;
  const previousChoice = selectedIndex > 0 ? choices[selectedIndex - 1] : undefined;
  const nextChoice = selectedIndex >= 0 ? choices[selectedIndex + 1] : undefined;

  useEffect(() => {
    const contentTitle = selectedEpisodeName ? `${movie.name} · ${selectedEpisodeName}` : movie.name;
    document.title = `${contentTitle} | HomeFlix`;
  }, [movie.name, selectedEpisodeName]);

  const [playerError, setPlayerError] = useState("");
  const [resumeSeconds, setResumeSeconds] = useState(0);
  const [resumeConfirmed, setResumeConfirmed] = useState(false);
  const [showResume, setShowResume] = useState(false);
  const [resumePlaybackRequested, setResumePlaybackRequested] = useState(false);
  const [playerAttempt, setPlayerAttempt] = useState(0);
  const [forceServerResolve, setForceServerResolve] = useState(false);
  const [cinemaLightsOff, setCinemaLightsOff] = useState(false);
  const lastSavedAt = useRef(0);
  const lastRemoteSavedAt = useRef(0);
  const [settings, setSettings] = useState<AppSettings>(() => getDefaultAppSettings());
  const { user } = useAuthUser();
  const activeUserId = user?.id || "guest";

  useEffect(() => startSyncCoordinator(activeUserId), [activeUserId]);

  useEffect(() => {
    const timer = window.setTimeout(() => setSettings(readAppSettings()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let active = true;
    const resetTimer = window.setTimeout(() => { if (active) { setPlayerError(""); setStream(null); setStreamKey(""); } }, 0);
    if (!selectedEpisodeKey) {
      const emptyTimer = window.setTimeout(() => setResolvingStream(false), 0);
      return () => { active = false; window.clearTimeout(resetTimer); window.clearTimeout(emptyTimer); };
    }
    if (!selectedEpisodeName) {
      const missingTimer = window.setTimeout(() => setResolvingStream(false), 0);
      return () => { active = false; window.clearTimeout(resetTimer); window.clearTimeout(missingTimer); };
    }
    if (selectedDirectUrl && !forceServerResolve) {
      const directStream: StreamResolveResult = { type: isMp4Url(selectedDirectUrl) ? "mp4" : "hls", url: selectedDirectUrl };
      const directTimer = window.setTimeout(() => { if (!active) return; setStream(directStream); setStreamKey(selectedEpisodeKey); setResolvingStream(false); }, 0);
      return () => { active = false; window.clearTimeout(resetTimer); window.clearTimeout(directTimer); };
    }
    const controller = new AbortController();
    let resolvingTimer: number | null = window.setTimeout(() => { if (active) setResolvingStream(true); resolvingTimer = null; }, 0);
    const stopResolving = () => { if (resolvingTimer !== null) { window.clearTimeout(resolvingTimer); resolvingTimer = null; } setResolvingStream(false); };
    const params = selectedEmbedUrl || (forceServerResolve && selectedDirectUrl)
      ? new URLSearchParams({ url: selectedEmbedUrl || selectedDirectUrl })
      : new URLSearchParams({ slug: movie.slug, episode: selectedEpisodeName });
    if (!selectedEmbedUrl && !(forceServerResolve && selectedDirectUrl) && selectedServerName) params.set("server", selectedServerName);
    void fetch(`/api/sources/${encodeURIComponent(movie.source)}/stream?${params.toString()}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => { const payload = await response.json() as { type?: string; token?: string; url?: string; host?: string; expiresAt?: number; error?: string; code?: string; requestId?: string }; if (!response.ok || !payload.token || (payload.type !== "hls" && payload.type !== "mp4")) throw new Error(payload.error || "Không tìm thấy direct stream."); return { type: payload.type as StreamResolveResult["type"], token: payload.token, ...(payload.url ? { url: payload.url } : {}), ...(payload.host ? { host: payload.host } : {}), ...(payload.expiresAt ? { expiresAt: payload.expiresAt } : {}) } as StreamResolveResult; })
      .then((resolved) => { if (!active) return; setStream(resolved); setStreamKey(selectedEpisodeKey); stopResolving(); })
      .catch((error: unknown) => { if (!active || (error instanceof DOMException && error.name === "AbortError")) return; setStream(null); setStreamKey(""); stopResolving(); const message = error instanceof Error ? error.message : "Không thể lấy direct stream."; setPlayerError(message); void reportClientError({ message, source: movie.source, stage: "stream-resolve", context: { slug: movie.slug, episode: selectedEpisodeName } }); });
    return () => { active = false; controller.abort(); window.clearTimeout(resetTimer); if (resolvingTimer !== null) window.clearTimeout(resolvingTimer); };
  }, [forceServerResolve, movie.slug, movie.source, playerAttempt, selectedDirectUrl, selectedEmbedUrl, selectedEpisodeKey, selectedEpisodeName, selectedServerName]);

  useEffect(() => {
    if (!settings.keepScreenAwake) return;
    const wakeLock = (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock;
    if (!wakeLock) return;
    let active = true;
    let sentinel: WakeLockSentinelLike | null = null;
    const release = () => { const current = sentinel; sentinel = null; if (current) void current.release().catch(() => undefined); };
    const request = async () => { if (!active || document.visibilityState !== "visible") return; try { sentinel = await wakeLock.request("screen"); } catch { /* Browser policy can deny wake lock. */ } };
    const onVisibilityChange = () => { if (document.visibilityState === "visible") void request(); else release(); };
    void request(); document.addEventListener("visibilitychange", onVisibilityChange);
    return () => { active = false; document.removeEventListener("visibilitychange", onVisibilityChange); release(); };
  }, [settings.keepScreenAwake]);

  useEffect(() => { if (user?.id) migrateGuestProgress(user.id); }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    void hydrateHistory(user.id).catch(() => undefined);
  }, [user?.id]);

  useEffect(() => {
    if (!selected) return;
    const timer = window.setTimeout(() => {
      const saved = getLocalProgress({ source: movie.source, slug: movie.slug, episodeName: selected.episode.name }, activeUserId);
      const usable = Boolean(saved && saved.progressSeconds > 30 && (!saved.totalSeconds || saved.totalSeconds - saved.progressSeconds > 20));
      setResumeSeconds(usable && saved ? saved.progressSeconds : 0);
      setShowResume(usable && settings.askBeforeResume);
      setResumeConfirmed(usable && !settings.askBeforeResume);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeUserId, movie.slug, movie.source, selected, settings.askBeforeResume]);

  const handleProgress = useCallback((currentSeconds: number, totalSeconds: number) => {
    if (!selected || !Number.isFinite(currentSeconds) || currentSeconds <= 0) return;
    const now = Date.now(); if (now - lastSavedAt.current < 10_000 && currentSeconds < totalSeconds - 3) return;
    lastSavedAt.current = now;
    const progress = { source: movie.source, slug: movie.slug, episodeName: selected.episode.name, progressSeconds: Math.round(currentSeconds), totalSeconds: Number.isFinite(totalSeconds) ? Math.round(totalSeconds) : 0, watchedAt: new Date().toISOString(), name: movie.name, posterUrl: movie.posterUrl, backdropUrl: movie.backdropUrl || "", embedUrl: "" };
    saveLocalProgress({ ...progress, userId: activeUserId });
    const nearingEnd = totalSeconds > 0 && currentSeconds >= totalSeconds - 3;
    if (user && (nearingEnd || now - lastRemoteSavedAt.current >= 15_000)) { lastRemoteSavedAt.current = now; void syncWatchProgress(activeUserId, progress); }
  }, [activeUserId, movie.backdropUrl, movie.name, movie.posterUrl, movie.slug, movie.source, selected, user]);

  function selectEpisode(key: string) {
    const nextChoice = choices.find((choice) => choice.key === key);
    if (nextChoice && pathname) {
      const params = new URLSearchParams(window.location.search);
      params.set("episode", nextChoice.episode.name);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }
    setPlayerError("");
    setPlayerAttempt((value) => value + 1);
    setStream(null);
    setStreamKey("");
    setResolvingStream(false);
    setResumeSeconds(0);
    setResumeConfirmed(false);
    setShowResume(false);
    setResumePlaybackRequested(false);
    setForceServerResolve(false);
    setSelectedKey(key);
  }

  const handlePlayerError = useCallback((message: string) => {
    if (activeStream?.url && !activeStream.token && !forceServerResolve) {
      setPlayerError("");
      setStream(null);
      setStreamKey("");
      setForceServerResolve(true);
      return;
    }
    setPlayerError(message);
    void reportClientError({ message, source: movie.source, stage: "player", context: { slug: movie.slug, episode: selectedEpisodeName, stream: activeStream?.type || "unknown" } });
  }, [activeStream, forceServerResolve, movie.slug, movie.source, selectedEpisodeName]);

  return (
    <div className={`hf-watch-page ${cinemaLightsOff ? "hf-watch-page--lights-off" : ""}`}>
      <SiteHeader desktopHidden={cinemaLightsOff} />
      <main id="main-content" className="hf-watch-main" aria-busy={resolvingStream}>
        <div className="hf-watch-topbar">
          <Link href={`/movie/${movie.source}/${movie.slug}`} className="hf-watch-back"><ArrowLeft size={13} weight="bold" /> {movie.name}</Link>
          <div className="hf-watch-topbar__right">
            <span className="hf-watch-source"><i aria-hidden="true" /> Direct HLS · {movie.source}</span>
            <button type="button" className={`hf-watch-lights ${cinemaLightsOff ? "hf-watch-lights--on" : ""}`} onClick={() => setCinemaLightsOff((value) => !value)}><Lightbulb size={14} weight={cinemaLightsOff ? "fill" : "bold"} /> {cinemaLightsOff ? "Bật đèn" : "Tắt đèn rạp"}</button>
          </div>
        </div>

        <div className="hf-watch-grid">
          <div className="hf-watch-main-column">
            <section className="hf-watch-stage" aria-label="Trình phát phim">
              <div className="hf-watch-stage__header"><span>{movie.name} {selected?.episode.name ? `· ${selected.episode.name}` : ""}</span><small role="status" aria-live="polite">{resolvingStream ? "Đang kết nối" : activeStream ? "Luồng direct sẵn sàng" : "Chờ luồng phát"}</small></div>
              <div className="hf-watch-stage__video">
                {resolvingStream ? <div className="hf-watch-loading"><CircleNotch size={34} weight="bold" className="animate-spin" /><strong>Đang kết nối direct stream</strong><span>Đang phân tích luồng video từ {movie.source.toUpperCase()}.</span></div> : activeStream ? <div className="relative h-full w-full"><HlsPlayer key={`${activeUserId}:${selectedKey}:${resumeSeconds}:${resumeConfirmed}:${resumePlaybackRequested}:${playerAttempt}:${activeStream.url || ""}:${activeStream.token || ""}`} stream={activeStream} title={`${movie.name} ${selected?.episode.name || ""}`} posterUrl={movie.backdropUrl || movie.posterUrl} initialTime={resumeConfirmed ? resumeSeconds : 0} autoPlay={resumePlaybackRequested || (resumeConfirmed && !showResume)} preferredQuality={settings.preferredQuality} previousEpisodeLabel={previousChoice?.episode.name} nextEpisodeLabel={nextChoice?.episode.name} autoNext={settings.autoPlayNextEpisode} onPreviousEpisode={previousChoice ? () => selectEpisode(previousChoice.key) : undefined} onNextEpisode={nextChoice ? () => selectEpisode(nextChoice.key) : undefined} onProgress={handleProgress} onPlaybackError={handlePlayerError} />{showResume ? <div className="hf-watch-resume" role="dialog" aria-modal="true" aria-labelledby="hf-watch-resume-title"><button type="button" className="hf-watch-resume__backdrop" aria-label="Đóng hộp thoại phát tiếp" onClick={() => setShowResume(false)} /><div className="hf-watch-resume__dialog"><button type="button" className="hf-watch-resume__close" aria-label="Đóng" onClick={() => setShowResume(false)}><X size={16} weight="bold" /></button><div className="hf-watch-resume__copy"><span>Tiến độ đã lưu</span><strong id="hf-watch-resume-title">Phát tiếp từ {formatSeconds(resumeSeconds)}?</strong><p>Bạn muốn tiếp tục từ vị trí đã xem hay phát lại từ đầu?</p></div><div className="hf-watch-resume__actions"><button type="button" onClick={() => { setResumeConfirmed(true); setShowResume(false); setResumePlaybackRequested(true); }}><Play size={12} weight="fill" /> Phát tiếp</button><button type="button" onClick={() => { setResumeSeconds(0); setResumeConfirmed(false); setShowResume(false); setResumePlaybackRequested(true); }}>Xem từ đầu</button></div></div></div> : null}</div> : <div className="hf-watch-empty"><WarningCircle size={35} color="var(--hf-red-soft)" /><strong>Không tìm thấy luồng phát trực tiếp</strong><span>{playerError || "Đang xử lý direct m3u8 từ máy chủ."}</span></div>}
              </div>
            </section>
            {playerError && activeStream ? <div className="hf-watch-error" role="alert"><span><WarningCircle size={14} /> Gặp sự cố phát video</span><button type="button" onClick={() => { setPlayerError(""); setPlayerAttempt((value) => value + 1); }}>Làm mới luồng</button></div> : null}
            <div className="hf-player-meta">
              <div className="hf-player-meta__copy"><h1>{movie.name}</h1><div className="hf-player-meta__source"><b>Đang phát</b> {selected?.episode.name || "Tập 1"} <span>·</span> {movie.source}</div></div>
            </div>
          </div>

          <aside className="hf-episode-panel" aria-labelledby="episode-panel-title">
            <div className="hf-episode-panel__header"><div><h2 id="episode-panel-title"><Television size={16} color="var(--hf-red-soft)" /> Chọn tập phim</h2><p>Chọn tập để đổi direct stream.</p></div><span className="hf-episode-panel__count">{choices.length} tập</span></div>
            <div className="hf-episode-panel__list">{movie.episodes.map((server) => <div key={server.name} className="hf-episode-group"><div className="hf-episode-group__heading"><span>{server.name || "Direct HLS"}</span><span>{server.episodes.length} tập</span></div><div className="hf-episode-grid">{server.episodes.map((episode) => { const key = `${server.name}:${episode.slug || episode.name}`; return <button key={key} type="button" onClick={() => selectEpisode(key)} className={`hf-episode-button ${selectedKey === key ? "hf-episode-button--active" : ""}`} aria-pressed={selectedKey === key}>{episode.name}</button>; })}</div></div>)}</div>
          </aside>
        </div>
      </main>
    </div>
  );
}

function formatSeconds(seconds: number) { const minutes = Math.floor(seconds / 60); const remaining = Math.floor(seconds % 60).toString().padStart(2, "0"); return `${minutes}:${remaining}`; }
function isSameEpisodeName(currentName: string, requestedName?: string) {
  if (!requestedName) return false;
  const normalize = (value: string) => value.trim().toLowerCase().replace(/^tập\s*/u, "").replace(/^episode\s*/i, "").replace(/^ep\s*/i, "").replace(/\s+/g, " ");
  const current = normalize(currentName);
  const requested = normalize(requestedName);
  if (current === requested) return true;
  return /^\d+$/.test(current) && /^\d+$/.test(requested) && Number(current) === Number(requested);
}
function isMp4Url(value: string) { return /\.mp4(?:$|[?#])/i.test(value); }
interface WakeLockSentinelLike { release: () => Promise<void>; }
interface WakeLockLike { request: (type: "screen") => Promise<WakeLockSentinelLike>; }
