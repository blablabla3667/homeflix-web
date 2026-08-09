"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import Hls from "hls.js";
import { ArrowsIn, ArrowsOut, Check, CircleNotch, FastForward, GearSix, Pause, PictureInPicture, Play, Rewind, SkipBack, SkipForward, SpeakerHigh, SpeakerSlash, WarningCircle } from "@phosphor-icons/react";
import type { StreamResolveResult } from "@/features/player/stream-resolver";
import type { PreferredQuality } from "@/services/settings/settings-storage";

type QualityOption = { index: number; label: string };
type TrackOption = { index: number; label: string };
type PlayerSettingsTab = "playback" | "tracks" | "stats";
type PipVideo = HTMLVideoElement & { requestPictureInPicture?: () => Promise<unknown>; webkitSetPresentationMode?: (mode: "inline" | "picture-in-picture") => void; webkitPresentationMode?: string; };
type VolumePreference = { volume: number; muted: boolean };

const PLAYER_VOLUME_STORAGE_KEY = "homeflix.player.volume.v1";
const PLAYER_CONTROLS_HIDE_DELAY_MS = 1_200;

export function HlsPlayer({ stream, posterUrl, title, isLive = false, initialTime = 0, autoPlay = false, preferredQuality = "auto", previousEpisodeLabel, nextEpisodeLabel, autoNext = false, onPreviousEpisode, onNextEpisode, onProgress, onPlaybackError }: { stream: Extract<StreamResolveResult, { type: "hls" | "mp4" }>; posterUrl?: string; title: string; isLive?: boolean; initialTime?: number; autoPlay?: boolean; preferredQuality?: PreferredQuality; previousEpisodeLabel?: string; nextEpisodeLabel?: string; autoNext?: boolean; onPreviousEpisode?: () => void; onNextEpisode?: () => void; onProgress?: (currentSeconds: number, totalSeconds: number) => void; onPlaybackError?: (message: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const controlsTimer = useRef<number | null>(null);
  const [error, setError] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [volumePreferenceReady, setVolumePreferenceReady] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isBuffering, setIsBuffering] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<PlayerSettingsTab>("playback");
  const [playbackRate, setPlaybackRate] = useState(1);
  const [qualities, setQualities] = useState<QualityOption[]>([]);
  const [selectedQuality, setSelectedQuality] = useState(-1);
  const [audioTracks, setAudioTracks] = useState<TrackOption[]>([]);
  const [subtitleTracks, setSubtitleTracks] = useState<TrackOption[]>([]);
  const [selectedAudioTrack, setSelectedAudioTrack] = useState(-1);
  const [selectedSubtitleTrack, setSelectedSubtitleTrack] = useState(-1);
  const [isPictureInPicture, setIsPictureInPicture] = useState(false);
  const [pictureInPictureSupported, setPictureInPictureSupported] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);
  const [autoNextCancelled, setAutoNextCancelled] = useState(false);
  const [videoResolution, setVideoResolution] = useState("-");
  const [bufferAhead, setBufferAhead] = useState(0);
  const [forceProxy, setForceProxy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const restoreTimer = window.setTimeout(() => {
      if (cancelled) return;
      try {
        const stored = window.localStorage.getItem(PLAYER_VOLUME_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as Partial<VolumePreference>;
          if (typeof parsed.volume === "number" && Number.isFinite(parsed.volume)) setVolume(Math.min(1, Math.max(0, parsed.volume)));
          if (typeof parsed.muted === "boolean") setIsMuted(parsed.muted);
        }
      } catch {
        // Ignore unavailable or malformed browser storage and keep the defaults.
      }
      setVolumePreferenceReady(true);
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(restoreTimer);
    };
  }, []);

  useEffect(() => {
    if (!volumePreferenceReady) return;
    try {
      window.localStorage.setItem(PLAYER_VOLUME_STORAGE_KEY, JSON.stringify({ volume, muted: isMuted } satisfies VolumePreference));
    } catch {
      // Ignore private-mode or quota errors; playback should continue normally.
    }
  }, [isMuted, volume, volumePreferenceReady]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.muted = isMuted || volume === 0;
  }, [isMuted, volume]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let hls: Hls | null = null;
    let networkRecoveries = 0;
    setError("");
    setHasEnded(false);
    setNextCountdown(null);
    setAutoNextCancelled(false);
    setQualities([]);
    setSelectedQuality(-1);
    setAudioTracks([]);
    setSubtitleTracks([]);
    setSelectedAudioTrack(-1);
    setSelectedSubtitleTrack(-1);
    setVideoResolution("-");
    setBufferAhead(0);
    hlsRef.current = null;

    const reportError = (message: string) => {
      setError(message);
      setIsBuffering(false);
      onPlaybackError?.(message);
    };
    const directPlaybackUrl = stream.url?.trim() || "";
    const proxiedPlaybackUrl = stream.token ? proxyUrl(stream.token) : "";
    const canFallbackToProxy = Boolean(directPlaybackUrl && proxiedPlaybackUrl);
    const playbackUrl = !forceProxy && directPlaybackUrl ? directPlaybackUrl : proxiedPlaybackUrl;
    if (!playbackUrl) {
      reportError("Không có URL phát video hợp lệ.");
      return;
    }
    let autoPlayAttempted = false;

    const handleVideoError = () => {
      if (canFallbackToProxy && !forceProxy) {
        setForceProxy(true);
        return;
      }
      reportError("Không thể phát trực tiếp từ URL hiện tại.");
    };
    video.addEventListener("error", handleVideoError);

    const seekToResume = () => {
      if (initialTime > 0 && Number.isFinite(video.duration) && initialTime < video.duration - 3) video.currentTime = initialTime;
    };
    const playWhenReady = () => {
      seekToResume();
      if (!autoPlay || autoPlayAttempted) return;
      autoPlayAttempted = true;
      void video.play().catch(async (playbackError: unknown) => {
        const name = playbackError instanceof Error ? playbackError.name : "PlaybackError";
        if (name !== "NotAllowedError") return;

        // A state update happens after the button gesture, so Chromium may
        // reject unmuted autoplay. Start silently, then restore the user's
        // volume preference once playback has begun.
        const restoreMuted = video.muted;
        video.muted = true;
        try {
          await video.play();
          video.muted = restoreMuted;
        } catch {
          // Keep the large play button available when autoplay is blocked.
        }
      });
    };
    video.addEventListener("loadedmetadata", playWhenReady);

    if (stream.type === "mp4") {
      video.src = playbackUrl;
      video.load();
      return () => {
        video.pause();
        video.removeEventListener("loadedmetadata", playWhenReady);
        video.removeEventListener("error", handleVideoError);
        video.removeAttribute("src");
        video.load();
        hlsRef.current = null;
      };
    }

    // Chromium-based browsers can return a misleading "maybe" for HLS. Prefer
    // hls.js whenever MediaSource is available; keep the native branch for Safari.
    if (!Hls.isSupported() && video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = playbackUrl;
      video.load();
      return () => {
        video.pause();
        video.removeEventListener("loadedmetadata", playWhenReady);
        video.removeEventListener("error", handleVideoError);
        video.removeAttribute("src");
        video.load();
        hlsRef.current = null;
      };
    }

    if (!Hls.isSupported()) {
      reportError("Trình duyệt này không hỗ trợ HLS trực tiếp.");
      video.removeEventListener("error", handleVideoError);
      return;
    }

    hls = new Hls({ enableWorker: true, lowLatencyMode: false });
    hlsRef.current = hls;
    hls.attachMedia(video);
    hls.on(Hls.Events.MEDIA_ATTACHED, () => hls?.loadSource(playbackUrl));
    hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
      setQualities(data.levels.map((level, index) => ({ index, label: level.height ? `${level.height}p` : `${Math.round(level.bitrate / 1000)} kbps` })));
      const preferredIndex = preferredQuality === "auto" ? -1 : pickQualityIndex(data.levels, preferredQuality);
      hls!.currentLevel = preferredIndex;
      setSelectedQuality(preferredIndex);
      playWhenReady();
    });
    hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, (_event, data) => {
      setAudioTracks(data.audioTracks.map((track, index) => ({ index, label: track.name || track.lang || `Audio ${index + 1}` })));
      setSelectedAudioTrack(hls?.audioTrack ?? -1);
    });
    hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, (_event, data) => {
      setSubtitleTracks(data.subtitleTracks.map((track, index) => ({ index, label: track.name || track.lang || `Phụ đề ${index + 1}` })));
      setSelectedSubtitleTrack(hls?.subtitleTrack ?? -1);
    });
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (!data.fatal) return;
      if (canFallbackToProxy && !forceProxy) {
        setForceProxy(true);
        return;
      }
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRecoveries < 1) {
        networkRecoveries += 1;
        hls?.startLoad();
        return;
      }
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR && networkRecoveries < 2) {
        networkRecoveries += 1;
        hls?.recoverMediaError();
        return;
      }
      reportError(`Không thể phát direct HLS (${data.type}).`);
    });

    return () => {
      video.removeEventListener("loadedmetadata", playWhenReady);
      video.removeEventListener("error", handleVideoError);
      hls?.destroy();
      hlsRef.current = null;
    };
  }, [autoPlay, forceProxy, initialTime, onPlaybackError, preferredQuality, stream]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    if (!hasEnded || !autoNext || autoNextCancelled || !nextEpisodeLabel || !onNextEpisode) return;
    let remaining = 5;
    const startTimer = window.setTimeout(() => setNextCountdown(remaining), 0);
    const timer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(timer);
        setNextCountdown(null);
        onNextEpisode();
        return;
      }
      setNextCountdown(remaining);
    }, 1000);
    return () => { window.clearTimeout(startTimer); window.clearInterval(timer); };
  }, [autoNext, autoNextCancelled, hasEnded, nextEpisodeLabel, onNextEpisode]);

  const reportPlaybackError = useCallback((message: string) => {
    setError(message);
    onPlaybackError?.(message);
  }, [onPlaybackError]);

  const clearControlsTimer = useCallback(() => {
    if (controlsTimer.current !== null) {
      window.clearTimeout(controlsTimer.current);
      controlsTimer.current = null;
    }
  }, []);

  const scheduleControlsHide = useCallback(() => {
    clearControlsTimer();
    if (videoRef.current?.paused) return;
    controlsTimer.current = window.setTimeout(() => setControlsVisible(false), PLAYER_CONTROLS_HIDE_DELAY_MS);
  }, [clearControlsTimer]);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    scheduleControlsHide();
  }, [scheduleControlsHide]);

  useEffect(() => () => {
    clearControlsTimer();
  }, [clearControlsTimer]);

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(document.fullscreenElement === playerRef.current);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    const video = videoRef.current as PipVideo | null;
    if (!video) return;
    setPictureInPictureSupported(Boolean(video.requestPictureInPicture || video.webkitSetPresentationMode));
    const syncPictureInPicture = () => {
      const pipDocument = document as Document & { pictureInPictureElement?: Element | null };
      setIsPictureInPicture(pipDocument.pictureInPictureElement === video || video.webkitPresentationMode === "picture-in-picture");
    };
    video.addEventListener("enterpictureinpicture", syncPictureInPicture);
    video.addEventListener("leavepictureinpicture", syncPictureInPicture);
    video.addEventListener("webkitpresentationmodechanged", syncPictureInPicture);
    return () => {
      video.removeEventListener("enterpictureinpicture", syncPictureInPicture);
      video.removeEventListener("leavepictureinpicture", syncPictureInPicture);
      video.removeEventListener("webkitpresentationmodechanged", syncPictureInPicture);
    };
  }, []);

  useEffect(() => {
    if (!showSettings) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !playerRef.current?.contains(event.target)) setShowSettings(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowSettings(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [showSettings]);

  const togglePlayback = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      if (video.ended) video.currentTime = 0;
      setHasEnded(false);
      void video.play().catch((err: unknown) => {
        const name = err instanceof Error ? err.name : "PlaybackError";
        if (name === "NotSupportedError" || name === "AbortError") return;
        const message = err instanceof Error ? err.message : String(err);
        reportPlaybackError(`Trình duyệt chặn phát video hoặc lỗi: ${message || name}`);
      });
    } else {
      video.pause();
    }
    revealControls();
  }, [reportPlaybackError, revealControls]);

  const seekBy = useCallback((seconds: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + seconds));
    revealControls();
  }, [revealControls]);

  const handleSeek = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(event.currentTarget.value);
    const video = videoRef.current;
    if (!video || !Number.isFinite(nextTime)) return;
    video.currentTime = nextTime;
    setCurrentTime(nextTime);
    revealControls();
  }, [revealControls]);

  const handleVolume = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const nextVolume = Number(event.currentTarget.value);
    const video = videoRef.current;
    if (!video || !Number.isFinite(nextVolume)) return;
    video.volume = nextVolume;
    video.muted = nextVolume === 0;
    setVolume(nextVolume);
    setIsMuted(nextVolume === 0);
  }, []);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.muted || video.volume === 0) {
      video.muted = false;
      video.volume = volume || 0.8;
      setVolume(volume || 0.8);
      setIsMuted(false);
    } else {
      video.muted = true;
      setIsMuted(true);
    }
    revealControls();
  }, [revealControls, volume]);

  const toggleFullscreen = useCallback((event?: React.MouseEvent) => {
    if (event) {
      event.stopPropagation();
    }
    const element = playerRef.current;
    if (!element) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void element.requestFullscreen().catch(() => reportPlaybackError("Không thể bật toàn màn hình trên trình duyệt này."));
    }
    revealControls();
  }, [revealControls, reportPlaybackError]);

  const selectQuality = useCallback((index: number) => {
    if (hlsRef.current) hlsRef.current.currentLevel = index;
    setSelectedQuality(index);
    setShowSettings(false);
    revealControls();
  }, [revealControls]);

  const selectAudioTrack = useCallback((index: number) => {
    if (hlsRef.current) hlsRef.current.audioTrack = index;
    setSelectedAudioTrack(index);
    setShowSettings(false);
    revealControls();
  }, [revealControls]);

  const selectSubtitleTrack = useCallback((index: number) => {
    if (hlsRef.current) {
      hlsRef.current.subtitleTrack = index;
      hlsRef.current.subtitleDisplay = index >= 0;
    }
    setSelectedSubtitleTrack(index);
    setShowSettings(false);
    revealControls();
  }, [revealControls]);

  const selectPlaybackRate = useCallback((rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) videoRef.current.playbackRate = rate;
    setShowSettings(false);
    revealControls();
  }, [revealControls]);

  const togglePictureInPicture = useCallback(async () => {
    const video = videoRef.current as PipVideo | null;
    if (!video) return;
    const pipDocument = document as Document & { pictureInPictureElement?: Element | null; exitPictureInPicture?: () => Promise<void> };
    try {
      if (pipDocument.pictureInPictureElement === video) {
        await pipDocument.exitPictureInPicture?.();
      } else if (video.requestPictureInPicture) {
        await video.requestPictureInPicture();
      } else if (video.webkitSetPresentationMode) {
        video.webkitSetPresentationMode("picture-in-picture");
      } else {
        reportPlaybackError("Trình duyệt này không hỗ trợ cửa sổ PiP.");
      }
    } catch {
      reportPlaybackError("Không thể bật cửa sổ PiP trên trình duyệt này.");
    }
    setShowSettings(false);
    revealControls();
  }, [revealControls, reportPlaybackError]);

  const replay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    setHasEnded(false);
    void video.play().catch(() => undefined);
    revealControls();
  }, [revealControls]);

  const cancelAutoNext = useCallback(() => {
    setAutoNextCancelled(true);
    setNextCountdown(null);
    revealControls();
  }, [revealControls]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === " " || event.key.toLowerCase() === "k") {
      event.preventDefault();
      togglePlayback();
    } else if (event.key === "ArrowLeft" || event.key.toLowerCase() === "j") {
      event.preventDefault();
      seekBy(-10);
    } else if (event.key === "ArrowRight" || event.key.toLowerCase() === "l") {
      event.preventDefault();
      seekBy(10);
    } else if (event.key.toLowerCase() === "m") {
      event.preventDefault();
      toggleMute();
    } else if (event.key.toLowerCase() === "f") {
      event.preventDefault();
      toggleFullscreen();
    } else if (event.key.toLowerCase() === "p") {
      event.preventDefault();
      void togglePictureInPicture();
    } else if (event.key.toLowerCase() === "s") {
      event.preventDefault();
      setShowSettings((value) => !value);
      revealControls();
    }
  }

  const progress = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const playerClassName = `player-video-wrap ${isLive ? "player-video-wrap--live" : ""} ${isPlaying ? "player-video-wrap--playing" : "player-video-wrap--paused"} ${controlsVisible ? "player-video-wrap--controls-visible" : "player-video-wrap--controls-hidden"}`;

  return <div ref={playerRef} className={playerClassName} tabIndex={0} role="region" aria-label={`Player ${title}`} onKeyDown={handleKeyDown} onFocusCapture={revealControls} onPointerMove={revealControls} onPointerLeave={scheduleControlsHide} onClick={togglePlayback}>
    <span className="player-corner-frame" aria-hidden="true" />
    <video
      ref={videoRef}
      className="player-video"
      controls={false}
      playsInline
      preload="metadata"
      poster={posterUrl}
      aria-label={title}
      onLoadedMetadata={(event) => {
        const video = event.currentTarget;
        setDuration(Number.isFinite(video.duration) ? video.duration : 0);
        setVideoResolution(video.videoWidth && video.videoHeight ? `${video.videoWidth} × ${video.videoHeight}` : "Tự động");
        if (initialTime > 0 && Number.isFinite(video.duration) && initialTime < video.duration - 3) video.currentTime = initialTime;
      }}
      onDurationChange={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
      onTimeUpdate={(event) => {
        const video = event.currentTarget;
        setCurrentTime(video.currentTime);
        if (video.buffered.length) setBufferAhead(Math.max(0, video.buffered.end(video.buffered.length - 1) - video.currentTime));
        onProgress?.(video.currentTime, video.duration);
      }}
      onPlay={() => { setIsPlaying(true); setHasEnded(false); setIsBuffering(false); revealControls(); }}
      onPlaying={() => setIsBuffering(false)}
      onWaiting={() => setIsBuffering(true)}
      onStalled={() => setIsBuffering(true)}
      onPause={() => { setIsPlaying(false); setIsBuffering(false); clearControlsTimer(); setControlsVisible(true); }}
      onEnded={() => { setIsPlaying(false); setHasEnded(true); setIsBuffering(false); clearControlsTimer(); setControlsVisible(true); }}
      onError={() => reportPlaybackError("Video không thể phát ở URL direct hiện tại.")}
    />
    {!isPlaying && !hasEnded ? <button type="button" className="player-big-play" aria-label="Phát phim" onClick={(event) => { event.stopPropagation(); togglePlayback(); }}><Play size={29} weight="fill" /></button> : null}
    {isBuffering && isPlaying ? <div className="player-buffering" role="status" aria-live="polite"><CircleNotch size={18} weight="bold" className="animate-spin" /><span>Đang tải đoạn tiếp theo</span></div> : null}
    {hasEnded ? <div className="player-ended" role="status" onClick={(event) => event.stopPropagation()}><span className="player-ended__eyebrow">Tập phim đã kết thúc</span><strong>{nextEpisodeLabel ? `Sẵn sàng xem ${nextEpisodeLabel}` : "Xem lại tập này"}</strong>{nextCountdown !== null ? <span className="player-ended__countdown">Tự chuyển sau {nextCountdown} giây</span> : null}<div className="player-ended__actions">{nextEpisodeLabel && onNextEpisode ? <button type="button" onClick={onNextEpisode}><FastForward size={15} weight="bold" /> Tập tiếp theo</button> : null}{nextCountdown !== null ? <button type="button" onClick={cancelAutoNext}>Ở lại</button> : null}<button type="button" onClick={replay}><Play size={15} weight="fill" /> Xem lại</button></div></div> : null}
    <div className="player-controls" onClick={(event) => event.stopPropagation()}>
      {!isLive ? <div className="player-controls__progress">
        <input className="player-progress" type="range" min="0" max={duration || 0} step="0.1" value={Math.min(currentTime, duration || 0)} aria-label="Tiến độ phim" style={{ "--player-progress": `${progress}%` } as CSSProperties} onChange={handleSeek} />
      </div> : null}
      <div className="player-controls__row">
        <button type="button" className="player-control" aria-label={isPlaying ? "Tạm dừng" : "Phát phim"} title={isPlaying ? "Tạm dừng" : "Phát phim"} onClick={togglePlayback}>{isPlaying ? <Pause size={17} weight="fill" /> : <Play size={17} weight="fill" />}</button>
        {!isLive && onPreviousEpisode ? <button type="button" className="player-control player-control--secondary player-control--episode" aria-label={`Tập trước: ${previousEpisodeLabel || "tập trước"}`} title={`Tập trước: ${previousEpisodeLabel || "tập trước"}`} onClick={onPreviousEpisode}><SkipBack size={17} weight="bold" /></button> : null}
        {!isLive ? <button type="button" className="player-control player-control--secondary" aria-label="Lùi 10 giây" title="Lùi 10 giây" onClick={() => seekBy(-10)}><Rewind size={16} weight="bold" /></button> : null}
        {!isLive ? <button type="button" className="player-control player-control--secondary" aria-label="Tiến 10 giây" title="Tiến 10 giây" onClick={() => seekBy(10)}><FastForward size={16} weight="bold" /></button> : null}
        {!isLive && onNextEpisode ? <button type="button" className="player-control player-control--secondary player-control--episode" aria-label={`Tập tiếp: ${nextEpisodeLabel || "tập tiếp"}`} title={`Tập tiếp: ${nextEpisodeLabel || "tập tiếp"}`} onClick={onNextEpisode}><SkipForward size={17} weight="bold" /></button> : null}
        <div className="player-volume"><button type="button" className="player-control player-control--secondary" aria-label={isMuted || volume === 0 ? "Bật âm thanh" : "Tắt âm thanh"} title={isMuted || volume === 0 ? "Bật âm thanh" : "Tắt âm thanh"} onClick={toggleMute}>{isMuted || volume === 0 ? <SpeakerSlash size={17} /> : <SpeakerHigh size={17} />}</button><input type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume} aria-label="Âm lượng" onChange={handleVolume} /></div>
        {isLive ? <span className="player-live-status" role="status"><i aria-hidden="true" /> ĐANG TRỰC TIẾP</span> : <span className="player-time"><strong>{formatTime(currentTime)}</strong><span>/</span>{formatTime(duration)}</span>}
        <span className="player-controls__spacer" />
        <div className="player-settings-wrap">
          <button type="button" className={`player-control player-control--secondary ${showSettings ? "player-control--active" : ""}`} aria-label="Cài đặt trình phát" aria-expanded={showSettings} title="Cài đặt trình phát (S)" onClick={() => { setShowSettings((value) => !value); revealControls(); }}><GearSix size={18} /></button>
        </div>
        <button type="button" className="player-control player-control--secondary player-control--pip" aria-label={isPictureInPicture ? "Đóng cửa sổ PiP" : "Mở cửa sổ PiP"} title={pictureInPictureSupported ? "Cửa sổ PiP (P)" : "PiP không được hỗ trợ"} disabled={!pictureInPictureSupported} onClick={() => void togglePictureInPicture()}><PictureInPicture size={18} /></button>
        <button type="button" className="player-control player-control--secondary" aria-label={isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"} title={isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"} onClick={toggleFullscreen}>{isFullscreen ? <ArrowsIn size={18} /> : <ArrowsOut size={18} />}</button>
      </div>
    </div>
    {showSettings ? <div className="player-settings" role="dialog" aria-label="Cài đặt trình phát" onClick={(event) => event.stopPropagation()}>
      <div className="player-settings__header"><strong>Cài đặt</strong><span>3 nhóm</span></div>
      <div className="player-settings__tabs" role="tablist" aria-label="Nhóm cài đặt trình phát">
        <button id="player-settings-tab-playback" type="button" role="tab" aria-selected={settingsTab === "playback"} className={settingsTab === "playback" ? "player-settings__tab player-settings__tab--active" : "player-settings__tab"} onClick={() => setSettingsTab("playback")}>Phát</button>
        <button id="player-settings-tab-tracks" type="button" role="tab" aria-selected={settingsTab === "tracks"} className={settingsTab === "tracks" ? "player-settings__tab player-settings__tab--active" : "player-settings__tab"} onClick={() => setSettingsTab("tracks")}>Ngôn ngữ</button>
        <button id="player-settings-tab-stats" type="button" role="tab" aria-selected={settingsTab === "stats"} className={settingsTab === "stats" ? "player-settings__tab player-settings__tab--active" : "player-settings__tab"} onClick={() => setSettingsTab("stats")}>Thông tin</button>
      </div>
      <div className="player-settings__panel" role="tabpanel" aria-labelledby={`player-settings-tab-${settingsTab}`}>
        {settingsTab === "playback" ? <>
          <div className="player-settings__section"><span className="player-settings__label">Chất lượng</span><button type="button" className="player-settings__option" aria-pressed={selectedQuality === -1} onClick={() => selectQuality(-1)}><span>Tự động</span>{selectedQuality === -1 ? <Check size={15} weight="bold" /> : null}</button>{qualities.map((quality) => <button key={`${quality.index}-${quality.label}`} type="button" className="player-settings__option" aria-pressed={selectedQuality === quality.index} onClick={() => selectQuality(quality.index)}><span>{quality.label}</span>{selectedQuality === quality.index ? <Check size={15} weight="bold" /> : null}</button>)}{qualities.length === 0 ? <small className="player-settings__hint">Tự động theo nguồn phát</small> : null}</div>
          {!isLive ? <div className="player-settings__section"><span className="player-settings__label">Tốc độ phát</span><div className="player-settings__rates">{[0.75, 1, 1.25, 1.5, 2].map((rate) => <button key={rate} type="button" className={`player-settings__rate ${playbackRate === rate ? "player-settings__rate--active" : ""}`} aria-pressed={playbackRate === rate} onClick={() => selectPlaybackRate(rate)}>{formatRate(rate)}</button>)}</div></div> : null}
        </> : null}
        {settingsTab === "tracks" ? <>
          <div className="player-settings__section"><span className="player-settings__label">Âm thanh</span><button type="button" className="player-settings__option" aria-pressed={selectedAudioTrack === -1} onClick={() => selectAudioTrack(-1)}><span>Mặc định</span>{selectedAudioTrack === -1 ? <Check size={15} weight="bold" /> : null}</button>{audioTracks.map((track) => <button key={`audio-${track.index}`} type="button" className="player-settings__option" aria-pressed={selectedAudioTrack === track.index} onClick={() => selectAudioTrack(track.index)}><span>{track.label}</span>{selectedAudioTrack === track.index ? <Check size={15} weight="bold" /> : null}</button>)}{audioTracks.length === 0 ? <small className="player-settings__hint">Nguồn không có audio track riêng</small> : null}</div>
          <div className="player-settings__section"><span className="player-settings__label">Phụ đề</span><button type="button" className="player-settings__option" aria-pressed={selectedSubtitleTrack === -1} onClick={() => selectSubtitleTrack(-1)}><span>Tắt</span>{selectedSubtitleTrack === -1 ? <Check size={15} weight="bold" /> : null}</button>{subtitleTracks.map((track) => <button key={`subtitle-${track.index}`} type="button" className="player-settings__option" aria-pressed={selectedSubtitleTrack === track.index} onClick={() => selectSubtitleTrack(track.index)}><span>{track.label}</span>{selectedSubtitleTrack === track.index ? <Check size={15} weight="bold" /> : null}</button>)}{subtitleTracks.length === 0 ? <small className="player-settings__hint">Nguồn chưa có phụ đề tách riêng</small> : null}</div>
        </> : null}
        {settingsTab === "stats" ? <div className="player-settings__section"><span className="player-settings__label">Thông số phát</span><dl className="player-settings__stats"><div><dt>Độ phân giải</dt><dd>{videoResolution}</dd></div><div><dt>Buffer</dt><dd>{bufferAhead.toFixed(1)} giây</dd></div><div><dt>Định dạng</dt><dd>{stream.type.toUpperCase()}</dd></div><div><dt>CDN</dt><dd>{stream.host || "unknown"}</dd></div></dl></div> : null}
      </div>
    </div> : null}
    {error ? <div className="player-error" role="alert"><strong><WarningCircle size={15} /> Không thể phát trực tiếp</strong><span>{error}</span></div> : null}
  </div>;
}

function formatTime(value: number) {
  if (!Number.isFinite(value) || value < 0) return "0:00";
  const totalSeconds = Math.floor(value);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return hours > 0 ? `${hours}:${minutes}:${seconds}` : `${Number(minutes)}:${seconds}`;
}

function formatRate(value: number) {
  return `${value}x`;
}

function pickQualityIndex(levels: ReadonlyArray<{ height?: number }>, preferred: PreferredQuality) {
  if (!levels.length || preferred === "auto") return -1;
  if (preferred === "4k") return levels.reduce((best, level, index) => (level.height || 0) > (levels[best]?.height || 0) ? index : best, 0);
  const target = preferred === "fullhd" ? 1080 : 720;
  const compatible = levels.map((level, index) => ({ index, height: level.height || 0 })).filter((level) => level.height > 0 && level.height <= target);
  if (compatible.length) return compatible.reduce((best, level) => level.height > best.height ? level : best).index;
  return levels.reduce((best, level, index) => Math.abs((level.height || 0) - target) < Math.abs((levels[best]?.height || 0) - target) ? index : best, 0);
}

function proxyUrl(token: string): string {
  return `/api/proxy/hls?token=${encodeURIComponent(token)}`;
}
