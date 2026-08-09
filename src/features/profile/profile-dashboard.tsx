"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Clock, FilmSlate, Gear, Heart, PencilSimple, Play, SignOut, SpinnerGap, Trash, UserCircle, WarningCircle } from "@phosphor-icons/react";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { listLocalFavorites, migrateGuestFavorites, type LocalFavorite } from "@/services/favorites/favorites-storage";
import { listLocalProgress, migrateGuestProgress, type LocalWatchProgress } from "@/services/history/history-storage";
import { hydrateFavorites, hydrateHistory, startSyncCoordinator } from "@/services/sync/sync-coordinator";
import { syncFavoriteChange, syncFavoriteClear, syncHistoryClear, syncHistoryDelete } from "@/services/sync/sync-coordinator";
import type { FavoriteRecord, WatchHistoryRecord } from "@/services/supabase/data-service";
import { getOptimizedImageUrl } from "@/lib/image-optimizer";

type HistoryItem = WatchHistoryRecord;
type HistoryGroup = { latest: HistoryItem; entries: HistoryItem[] };

export function ProfileDashboard() {
  const { user, loading: authLoading } = useAuthUser();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [avatarImageFailedUrl, setAvatarImageFailedUrl] = useState<string | null>(null);
  const groupedHistory = useMemo(() => groupHistoryByMovie(history), [history]);

  useEffect(() => startSyncCoordinator(user?.id || "guest"), [user?.id]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      const userId = user?.id || "guest";
      if (user?.id) {
        migrateGuestProgress(user.id);
        migrateGuestFavorites(user.id);
      }
      const localHistory = listLocalProgress(userId).map((entry) => localHistoryToRecord(entry, userId));
      const localFavorites = listLocalFavorites(userId).map((entry) => localFavoriteToRecord(entry, userId));
      try {
        const [remoteHistory, remoteFavorites] = user?.id ? await Promise.all([hydrateHistory(user.id), hydrateFavorites(user.id)]) : [localHistory, localFavorites];
        if (active) {
          setHistory(user?.id ? remoteHistory : localHistory);
          setFavorites(user?.id ? remoteFavorites : localFavorites);
        }
      } catch (loadError) {
        if (active) {
          setHistory(localHistory);
          setFavorites(localFavorites);
          setError(loadError instanceof Error ? loadError.message : "Không tải được dữ liệu đồng bộ.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    if (!authLoading) void load();
    return () => { active = false; };
  }, [authLoading, user?.id]);

  async function signOut() {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    await client.auth.signOut();
    window.location.assign("/");
  }

  async function removeHistory(group: HistoryGroup) {
    const userId = user?.id || "guest";
    await Promise.all(group.entries.map((entry) => syncHistoryDelete(userId, { source: entry.source, slug: entry.slug, episodeName: entry.episodeName })));
    setHistory((current) => current.filter((item) => !(item.source === group.latest.source && item.slug === group.latest.slug)));
  }

  async function removeFavorite(entry: FavoriteRecord) {
    await syncFavoriteChange(user?.id || "guest", { source: entry.source, slug: entry.slug, name: entry.name, posterUrl: entry.posterUrl, type: entry.type }, false);
    setFavorites((current) => current.filter((item) => !(item.source === entry.source && item.slug === entry.slug)));
  }

  async function clearHistory() {
    if (!window.confirm("Xóa toàn bộ lịch sử xem trên tài khoản này?")) return;
    await syncHistoryClear(user?.id || "guest");
    setHistory([]);
  }

  async function clearFavorites() {
    if (!window.confirm("Xóa toàn bộ danh sách yêu thích trên tài khoản này?")) return;
    await syncFavoriteClear(user?.id || "guest");
    setFavorites([]);
  }

  const initials = useMemo(() => (user?.displayName || user?.email || "Guest").trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join(""), [user]);

  if (authLoading || loading) {
    return <div className="hf-profile-state hf-profile-state--loading"><div className="hf-profile-skeleton hf-profile-skeleton--hero" /><div className="hf-profile-skeleton-grid"><div className="hf-profile-skeleton" /><div className="hf-profile-skeleton" /></div><span><SpinnerGap className="spin" size={16} /> Đang tải không gian của bạn</span></div>;
  }

  if (!user) {
    return <div className="hf-profile hf-profile--guest">
      <section className="hf-profile-guest" aria-labelledby="guest-profile-title">
        <div className="hf-profile-guest__visual" aria-hidden="true"><div className="hf-profile-guest__mark"><UserCircle size={30} weight="duotone" /></div><span>YOUR<br />WATCHLIST</span></div>
        <div className="hf-profile-guest__content"><p className="hf-profile-kicker">Không gian cá nhân</p><h1 id="guest-profile-title">Giữ lại nhịp xem của bạn.</h1><p>Đăng nhập để đồng bộ lịch sử và danh sách yêu thích giữa web và app.</p><div className="hf-profile-guest__actions"><Link href="/login?next=%2Fprofile" className="hf-button hf-button--primary">Đăng nhập ngay <ArrowRight size={16} weight="bold" /></Link><Link href="/explore" className="hf-button hf-button--quiet">Khám phá phim</Link></div><div className="hf-profile-guest__note"><FilmSlate size={16} /><span>{groupedHistory.length ? `Thiết bị này có ${groupedHistory.length} phim đã xem gần đây.` : "Lịch sử trên thiết bị sẽ được giữ lại khi bạn đăng nhập."}</span></div></div>
      </section>
    </div>;
  }

  return <div className="hf-profile hf-profile--dashboard">
    <section className="hf-profile-hero" aria-labelledby="profile-title">
      <div className="hf-profile-hero__main">
        <div className="hf-profile-avatar" role="img" aria-label={user.avatarUrl && avatarImageFailedUrl !== user.avatarUrl ? "Avatar tài khoản" : "Chữ viết tắt tài khoản"}>
          {user.avatarUrl && avatarImageFailedUrl !== user.avatarUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={user.avatarUrl} alt="" aria-hidden="true" onError={() => setAvatarImageFailedUrl(user.avatarUrl)} />
            </>
          ) : initials}
        </div>
        <div className="hf-profile-head__copy"><p className="hf-profile-kicker"><span className="hf-profile-kicker__dot" aria-hidden="true" /> HomeFlix / Tài khoản</p><h1 id="profile-title">{user.displayName || "Thành viên"}</h1><p>{user.email}</p><div className="hf-profile-identity"><span><i aria-hidden="true" /> {user.tier}</span><span>{user.emailConfirmedAt ? "Email đã xác nhận" : "Chưa xác nhận email"}</span></div></div>
      </div>
      <div className="hf-profile-head__actions"><Link href="/profile/edit" className="hf-button hf-button--primary"><PencilSimple size={16} /> Sửa hồ sơ</Link><Link href="/settings" className="hf-button hf-button--quiet"><Gear size={16} /> Cài đặt</Link><button type="button" className="hf-button hf-button--quiet" onClick={signOut}><SignOut size={16} /> Đăng xuất</button></div>
    </section>

    {error || !user.emailConfirmedAt ? <div className="hf-profile-notices">{error ? <div className="hf-profile-notice"><WarningCircle size={18} /><span>{error}</span></div> : null}{!user.emailConfirmedAt ? <div className="hf-profile-notice hf-profile-notice--warning"><WarningCircle size={18} /><span>Email chưa được xác nhận. Kiểm tra hộp thư để hoàn tất tài khoản.</span></div> : null}</div> : null}

    <section className="hf-profile-summary" aria-label="Tóm tắt thư viện"><div className="hf-profile-summary__item"><span className="hf-profile-summary__icon"><Clock size={18} /></span><span className="hf-profile-summary__copy"><span>Lịch sử xem</span><strong>{groupedHistory.length}</strong><small>Phim đã bắt đầu</small></span></div><div className="hf-profile-summary__item"><span className="hf-profile-summary__icon"><Heart size={18} /></span><span className="hf-profile-summary__copy"><span>Yêu thích</span><strong>{favorites.length}</strong><small>Đang chờ bạn xem</small></span></div><div className="hf-profile-summary__item"><span className="hf-profile-summary__icon"><FilmSlate size={18} /></span><span className="hf-profile-summary__copy"><span>Gói hiện tại</span><strong>{user.tier}</strong><small>Đồng bộ cùng app</small></span></div></section>

    <section className="hf-profile-grid">
      <ProfilePanel icon={<Clock size={17} />} kicker="Xem gần đây" title="Tiếp tục xem" count={groupedHistory.length} onClear={history.length ? clearHistory : undefined}>
        {groupedHistory.length ? <div className="hf-profile-list">{groupedHistory.map((group) => <HistoryRow key={`${group.latest.source}:${group.latest.slug}`} entry={group.latest} onRemove={() => void removeHistory(group)} />)}</div> : <EmptyPanel icon={<Clock size={28} />} text="Bạn chưa xem phim nào." />}
      </ProfilePanel>
      <ProfilePanel icon={<Heart size={17} />} kicker="Thư viện" title="Yêu thích" count={favorites.length} onClear={favorites.length ? clearFavorites : undefined}>
        {favorites.length ? <div className="hf-profile-list">{favorites.slice(0, 12).map((favorite) => <FavoriteRow key={`${favorite.source}:${favorite.slug}`} favorite={favorite} onRemove={() => void removeFavorite(favorite)} />)}</div> : <EmptyPanel icon={<Heart size={28} />} text="Chưa có phim yêu thích." />}
      </ProfilePanel>
    </section>
  </div>;
}

function ProfilePanel({ icon, kicker, title, count, onClear, children }: { icon: React.ReactNode; kicker: string; title: string; count: number; onClear?: () => void; children: React.ReactNode }) {
  return <section className="hf-profile-panel"><header className="hf-profile-panel__heading"><div><p className="hf-profile-kicker"><span aria-hidden="true">{icon}</span><span>{kicker}</span></p><h2>{title}</h2></div><div className="hf-profile-panel__tools"><span>{count} mục</span>{onClear ? <button type="button" onClick={onClear} aria-label={`Xóa toàn bộ ${title.toLowerCase()}`} title={`Xóa toàn bộ ${title.toLowerCase()}`}><Trash size={14} /></button> : null}</div></header>{children}</section>;
}

function HistoryRow({ entry, onRemove }: { entry: HistoryItem; onRemove: () => void }) {
  const progress = entry.totalSeconds > 0 ? Math.min(100, Math.round((entry.progressSeconds / entry.totalSeconds) * 100)) : 0;
  const thumbnail = getOptimizedImageUrl(entry.posterUrl || entry.backdropUrl || "", { width: 120, height: 160, quality: 80, fallback: "" });
  return <div className="hf-profile-row-wrap"><Link href={`/watch/${entry.source}/${entry.slug}?episode=${encodeURIComponent(entry.episodeName)}`} className="hf-profile-row"><div className="hf-profile-row__art">{thumbnail ? <Image src={thumbnail} alt={entry.name || entry.slug} fill sizes="64px" unoptimized /> : <FilmSlate size={22} />}</div><div className="hf-profile-row__copy"><strong>{entry.name || entry.slug}</strong><span>{entry.source.toUpperCase()} <i aria-hidden="true" /> {formatEpisode(entry.episodeName)} <i aria-hidden="true" /> {formatSeconds(entry.progressSeconds)}</span><div className="hf-profile-row__progress"><span style={{ width: `${Math.max(4, progress)}%` }} /></div></div><Play className="hf-profile-row__arrow" size={16} weight="fill" /></Link><button type="button" className="hf-profile-row__remove" onClick={onRemove} aria-label={`Xóa ${entry.name || entry.slug} khỏi lịch sử`} title="Xóa khỏi lịch sử"><Trash size={14} /></button></div>;
}

function FavoriteRow({ favorite, onRemove }: { favorite: FavoriteRecord; onRemove: () => void }) {
  const thumbnail = getOptimizedImageUrl(favorite.posterUrl || "", { width: 120, height: 160, quality: 80, fallback: "" });
  return <div className="hf-profile-row-wrap"><Link href={`/movie/${favorite.source}/${favorite.slug}`} className="hf-profile-row"><div className="hf-profile-row__art">{thumbnail ? <Image src={thumbnail} alt={favorite.name || favorite.slug} fill sizes="64px" unoptimized /> : <FilmSlate size={22} />}</div><div className="hf-profile-row__copy"><strong>{favorite.name || favorite.slug}</strong><span>{favorite.source.toUpperCase()} <i aria-hidden="true" /> {favorite.type || "Phim"}</span></div><ArrowRight className="hf-profile-row__arrow" size={16} weight="bold" /></Link><button type="button" className="hf-profile-row__remove" onClick={onRemove} aria-label={`Xóa ${favorite.name || favorite.slug} khỏi yêu thích`} title="Xóa khỏi yêu thích"><Trash size={14} /></button></div>;
}

function EmptyPanel({ icon, text }: { icon: React.ReactNode; text: string }) {
  return <div className="hf-profile-empty"><span>{icon}</span><p>{text}</p><Link href="/explore">Khám phá thư viện <ArrowRight size={14} /></Link></div>;
}

function localHistoryToRecord(entry: LocalWatchProgress, userId: string): HistoryItem {
  return { userId, source: entry.source, slug: entry.slug, episodeName: entry.episodeName, name: entry.name || entry.slug, posterUrl: entry.posterUrl || "", backdropUrl: entry.backdropUrl || "", embedUrl: entry.embedUrl || "", progressSeconds: entry.progressSeconds, totalSeconds: entry.totalSeconds, watchedAt: entry.watchedAt };
}

function localFavoriteToRecord(entry: LocalFavorite, userId: string): FavoriteRecord {
  return { userId, source: entry.source, slug: entry.slug, name: entry.name, posterUrl: entry.posterUrl, type: entry.type, savedAt: entry.savedAt };
}

function groupHistoryByMovie(entries: HistoryItem[]): HistoryGroup[] {
  const groups = new Map<string, HistoryGroup>();
  for (const entry of entries) {
    const key = `${entry.source}:${entry.slug}`;
    const group = groups.get(key);
    if (!group) {
      groups.set(key, { latest: entry, entries: [entry] });
      continue;
    }
    group.entries.push(entry);
    if (entry.watchedAt > group.latest.watchedAt) group.latest = entry;
  }
  return [...groups.values()].sort((left, right) => right.latest.watchedAt.localeCompare(left.latest.watchedAt));
}

function formatEpisode(value: string) {
  return value.trim();
}

function formatSeconds(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remaining}`;
}
