"use client";

import { useEffect, useState } from "react";
import { Heart, SignIn, SpinnerGap } from "@phosphor-icons/react";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { hasLocalFavorite } from "@/services/favorites/favorites-storage";
import { hydrateFavorites, startSyncCoordinator, syncFavoriteChange } from "@/services/sync/sync-coordinator";
import type { Movie } from "@/sources/types";

export function FavoriteButton({ movie }: { movie: Movie }) {
  const { user, loading: authLoading } = useAuthUser();
  const [active, setActive] = useState(false);
  const [working, setWorking] = useState(false);

  useEffect(() => startSyncCoordinator(user?.id || "guest"), [user?.id]);

  useEffect(() => {
    let activeRequest = true;
    const userId = user?.id || "guest";
    // Local storage is the optimistic source for the initial button state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActive(hasLocalFavorite(movie.source, movie.slug, userId));
    const refresh = () => {
      setActive(hasLocalFavorite(movie.source, movie.slug, userId));
      if (!user?.id) return;
      void hydrateFavorites(user.id).then((favorites) => {
        if (activeRequest) setActive(favorites.some((favorite) => favorite.source === movie.source && favorite.slug === movie.slug));
      }).catch(() => undefined);
    };
    window.addEventListener("homeflix:favorites-changed", refresh);
    if (user?.id) refresh();
    return () => { activeRequest = false; window.removeEventListener("homeflix:favorites-changed", refresh); };
  }, [movie.slug, movie.source, user?.id]);

  async function toggle() {
    if (!user) {
      window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    const nextValue = !active;
    setActive(nextValue);
    setWorking(true);
    try {
      await syncFavoriteChange(user.id, movie, nextValue);
    } catch {
      setActive(!nextValue);
    } finally {
      setWorking(false);
    }
  }

  return <button type="button" className={active ? "hf-button hf-button--quiet hf-detail-favorite hf-detail-favorite--active" : "hf-button hf-button--quiet hf-detail-favorite"} onClick={toggle} disabled={working || authLoading} aria-label={user ? (active ? "Bỏ khỏi yêu thích" : "Thêm vào yêu thích") : "Đăng nhập để lưu yêu thích"}>{working ? <SpinnerGap className="spin" size={17} /> : user ? <Heart size={17} weight={active ? "fill" : "regular"} /> : <SignIn size={17} />}{active ? "Đã lưu" : user ? "Yêu thích" : "Đăng nhập để lưu"}</button>;
}
