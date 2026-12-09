"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import api from "@/lib/api";
import { authApi } from "@/lib/services";
import { requestWalletSigner } from "@/lib/metamask";
import { getErrorMessage } from "@/lib/utils";
import type { AuthSession, AuthUser } from "@/types";

const TOKEN_KEY = "chainvote_token";

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  /** false until localStorage has been read (avoids flashing the sign-in screen on reload) */
  isReady: boolean;
  isLoadingUser: boolean;

  /** The wallet linked to this account, or null. Only used to confirm votes and admin transactions. */
  address: string | null;
  hasWallet: boolean;
  isLinkingWallet: boolean;

  login: (email: string, password: string) => Promise<AuthUser>;
  register: (name: string, email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  updateProfile: (name: string) => Promise<void>;
  /** Opens the wallet once, asks for a free signature and attaches the wallet to the account. Resolves to success. */
  linkWallet: () => Promise<boolean>;
  unlinkWallet: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const readToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null; // storage blocked (private mode / policy): behave as signed out
  }
};

/**
 * One source of truth for "who is signed in" across the whole app.
 *
 * The session is an ordinary JWT obtained with email + password. A wallet is a separate, optional thing that is
 * attached to the account once (Settings) and is only touched again to confirm a vote or an admin transaction.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [hasToken, setHasToken] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(false);
  const [isLinkingWallet, setIsLinkingWallet] = useState(false);

  useEffect(() => {
    try {
      localStorage.removeItem("chainvote_address"); // left over from the old wallet sign-in
    } catch {
      /* ignore */
    }
    setHasToken(Boolean(readToken()));
    setIsReady(true);
  }, []);

  const applySession = useCallback((session: AuthSession) => {
    try {
      localStorage.setItem(TOKEN_KEY, session.token);
    } catch {
      toast.error("Your browser is blocking storage, so you will be signed out when you leave this page.");
    }
    setHasToken(true);
    setUser(session.user);
  }, []);

  const clearSession = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
    setHasToken(false);
    setUser(null);
  }, []);

  // Load the profile whenever a session exists but the user object is not known yet (page reload).
  useEffect(() => {
    if (!hasToken || user) return;
    let cancelled = false;
    setIsLoadingUser(true);
    authApi
      .me()
      .then((me) => !cancelled && setUser(me))
      .catch((err: { response?: { status?: number } }) => {
        if (cancelled) return;
        // A 401 is handled by the response interceptor below.
        if (err.response?.status !== 401) toast.error(getErrorMessage(err, "Could not load your profile"));
      })
      .finally(() => !cancelled && setIsLoadingUser(false));
    return () => {
      cancelled = true;
    };
  }, [hasToken, user]);

  // lib/api.ts wipes the token on any 401 without telling React, and another tab can sign out too.
  // Keep React in step, otherwise the UI would look signed in while every request fails.
  const hasTokenRef = useRef(hasToken);
  hasTokenRef.current = hasToken;

  useEffect(() => {
    const endSession = (message: string) => {
      if (!hasTokenRef.current) return; // a failed sign-in attempt is not a lost session
      clearSession();
      toast.info(message);
    };

    const interceptorId = api.interceptors.response.use(
      (response) => response,
      (error: { response?: { status?: number }; config?: { url?: string } }) => {
        const url = error.config?.url ?? "";
        const isCredentialCall = url.startsWith("/auth/login") || url.startsWith("/auth/register") || url.startsWith("/auth/change-password");
        if (error.response?.status === 401 && !isCredentialCall) endSession("Your session expired. Please sign in again.");
        return Promise.reject(error);
      }
    );

    const onStorage = (e: StorageEvent) => {
      if (e.key === TOKEN_KEY && !e.newValue) endSession("You were signed out in another tab.");
    };
    window.addEventListener("storage", onStorage);

    return () => {
      api.interceptors.response.eject(interceptorId);
      window.removeEventListener("storage", onStorage);
    };
  }, [clearSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await authApi.login({ email, password });
      applySession(session);
      return session.user;
    },
    [applySession]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const session = await authApi.register({ name, email, password });
      applySession(session);
      return session.user;
    },
    [applySession]
  );

  const logout = useCallback(() => clearSession(), [clearSession]);

  const updateProfile = useCallback(async (name: string) => {
    setUser(await authApi.updateProfile({ name }));
  }, []);

  const linkWallet = useCallback(async () => {
    setIsLinkingWallet(true);
    try {
      const { address, signer } = await requestWalletSigner();
      const { message } = await authApi.walletNonce(address);
      const signature = await signer.signMessage(message); // free: proves ownership, sends no transaction
      applySession(await authApi.linkWallet({ walletAddress: address, signature })); // token is reissued: the role may have changed
      return true;
    } catch (err) {
      const code = (err as { code?: number | string }).code;
      const rejected = code === 4001 || code === "ACTION_REJECTED";
      toast.error(rejected ? "Verification was cancelled." : getErrorMessage(err, "Could not verify your identity. Please try again."));
      return false;
    } finally {
      setIsLinkingWallet(false);
    }
  }, [applySession]);

  const unlinkWallet = useCallback(async () => {
    try {
      setUser(await authApi.unlinkWallet());
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not remove the verified identity."));
      return false;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: hasToken,
      isAdmin: user?.role === "ADMIN",
      isReady,
      isLoadingUser,
      address: user?.walletAddress ?? null,
      hasWallet: Boolean(user?.walletAddress),
      isLinkingWallet,
      login,
      register,
      logout,
      updateProfile,
      linkWallet,
      unlinkWallet,
    }),
    [user, hasToken, isReady, isLoadingUser, isLinkingWallet, login, register, logout, updateProfile, linkWallet, unlinkWallet]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
