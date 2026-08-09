"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Play } from "@phosphor-icons/react";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { listLocalProgress } from "@/services/history/history-storage";
import { normalizeEpisodeName } from "@/services/history/episode-name";
import type { ApiSource, EpisodeServer } from "@/sources/types";

export function DetailWatchButton({ source, slug, episodes, firstEpisode }: { source: ApiSource; slug: string; episodes: EpisodeServer[]; firstEpisode?: string }) {
  const { user } = useAuthUser();
  const activeUserId = user?.id || "guest";
  const [resumeEpisode, setResumeEpisode] = useState("");
  const hasEpisodes = episodes.some((server) => server.episodes.length > 0);
  const episodeNames = useMemo(() => new Set(episodes.flatMap((server) => server.episodes.map((episode) => normalizeEpisodeName(episode.name)))), [episodes]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const latest = listLocalProgress(activeUserId)
        .filter((entry) => entry.source === source && entry.slug === slug && entry.progressSeconds > 30 && (!entry.totalSeconds || entry.totalSeconds - entry.progressSeconds > 20) && episodeNames.has(normalizeEpisodeName(entry.episodeName)))
        .sort((left, right) => right.watchedAt.localeCompare(left.watchedAt))[0];
      setResumeEpisode(latest?.episodeName || "");
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeUserId, episodeNames, slug, source]);

  const episode = resumeEpisode || firstEpisode;
  const href = episode ? `/watch/${source}/${slug}?episode=${encodeURIComponent(episode)}` : `/watch/${source}/${slug}`;
  if (!hasEpisodes) {
    return <button type="button" className="hf-button hf-button--primary" disabled title="Phim chưa có tập để phát"><Play size={17} weight="fill" /> Chưa có tập</button>;
  }
  return <Link href={href} className="hf-button hf-button--primary"><Play size={17} weight="fill" /> {resumeEpisode ? "Xem tiếp" : "Xem ngay"}</Link>;
}
