"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getScopedSupabaseBrowserClient, type AuthScope } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { mapSupabaseUser, type HomeFlixUser } from "@/services/supabase/auth-service";

export function useAuthUser(scope: AuthScope = "tv") {
  const [user, setUser] = useState<HomeFlixUser | null>(null);
  const [loading, setLoading] = useState(() => isSupabaseConfigured());

  useEffect(() => {
    const client = getScopedSupabaseBrowserClient(scope);
    if (!client) return;
    let active = true;
    void client.auth.getUser().then(({ data }) => {
      if (active) {
        setUser(data.user ? mapSupabaseUser(data.user) : null);
        setLoading(false);
      }
    });
    const { data: listener } = client.auth.onAuthStateChange((_event, session: Session | null) => {
      if (!active) return;
      setUser(session?.user ? mapSupabaseUser(session.user) : null);
      setLoading(false);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [scope]);

  return { user, loading };
}
