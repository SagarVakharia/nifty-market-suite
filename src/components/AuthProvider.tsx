"use client";

import type { User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  createSupabaseBrowserClient,
  getCachedBrowserUser,
  invalidateCachedAuthUser,
} from "@/lib/supabase/browser";
import { invalidateClientApiCache } from "@/lib/clientApiCache";

const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

interface AuthContextValue {
  user: User | null;
  email: string | null;
  ready: boolean;
  authError: string | null;
  configured: boolean;
  refreshAuth: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  email: null,
  ready: false,
  authError: null,
  configured: supabaseConfigured,
  refreshAuth: async () => null,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!supabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshAuth = useCallback(async () => {
    if (!supabaseConfigured) {
      setUser(null);
      setReady(true);
      return null;
    }
    try {
      const { user: fetchedUser, error } = await getCachedBrowserUser({ force: true });
      if (error && error.name !== "AuthSessionMissingError") {
        setAuthError("Unable to check your sign-in session.");
      } else {
        setAuthError(null);
      }
      setUser(fetchedUser);
      setReady(true);
      return fetchedUser;
    } catch {
      setAuthError("Unable to check your sign-in session.");
      setReady(true);
      return null;
    }
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) {
      setReady(true);
      return;
    }

    let active = true;
    getCachedBrowserUser()
      .then(({ user: fetchedUser, error }) => {
        if (!active) return;
        if (error && error.name !== "AuthSessionMissingError") {
          setAuthError("Unable to check your sign-in session.");
        } else {
          setAuthError(null);
        }
        setUser(fetchedUser);
        setReady(true);
      })
      .catch(() => {
        if (!active) return;
        setAuthError("Unable to check your sign-in session.");
        setReady(true);
      });

    const supabase = createSupabaseBrowserClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        event === "SIGNED_IN" ||
        event === "SIGNED_OUT" ||
        event === "USER_UPDATED" ||
        event === "TOKEN_REFRESHED"
      ) {
        invalidateCachedAuthUser();
        if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
          invalidateClientApiCache();
        }
      }
      setUser(session?.user ?? null);
      setAuthError(null);
      setReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        email: user?.email ?? null,
        ready,
        authError,
        configured: supabaseConfigured,
        refreshAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
