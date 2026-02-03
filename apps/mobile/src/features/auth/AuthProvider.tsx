import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { PropsWithChildren } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Platform } from 'react-native';

import { getSupabaseClient } from '@/services/supabase';
import { captureException, setSentryUser } from '@/services/sentry';
import { identify, resetAnalytics } from '@/services/analytics';
import { log } from '@/lib/logger';
import { getErrorCode } from '@/lib/errors';

type AuthState = {
  isReady: boolean;
  session: Session | null;
  user: User | null;
};

type AuthActions = {
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUpWithPassword: (email: string, password: string) => Promise<void>;
  signInWithApple: () => Promise<void>;
  signOut: () => Promise<void>;
};

type AuthContextValue = AuthState & AuthActions;

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [isReady, setIsReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: null | (() => void) = null;

    (async () => {
      try {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase.auth.getSession();
        if (cancelled) return;
        if (error) {
          captureException(error, { scope: 'auth', op: 'getSession' });
        }

        setSession(data.session ?? null);
        setUser(data.session?.user ?? null);
        setIsReady(true);

        const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
          setSession(nextSession);
          setUser(nextSession?.user ?? null);
        });

        unsubscribe = () => subscription.subscription.unsubscribe();
      } catch (error) {
        log.warn('AuthProvider failed to initialize (missing config?)', {
          error: error instanceof Error ? error.message : String(error),
        });
        if (cancelled) return;
        setSession(null);
        setUser(null);
        setIsReady(true);
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!isReady) return;
    setSentryUser(user ? { id: user.id, email: user.email } : null);
    if (user) identify(user.id);
    else resetAnalytics();
  }, [isReady, user]);

  const value = useMemo<AuthContextValue>(() => {
    return {
      isReady,
      session,
      user,
      signInWithPassword: async (email, password) => {
        const supabase = getSupabaseClient();
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      },
      signUpWithPassword: async (email, password) => {
        const supabase = getSupabaseClient();
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
      },
      signInWithApple: async () => {
        if (Platform.OS !== 'ios') {
          throw new Error('Apple Sign In is only supported on iOS in this MVP build.');
        }

        const supabase = getSupabaseClient();

        let credential: AppleAuthentication.AppleAuthenticationCredential;
        try {
          credential = await AppleAuthentication.signInAsync({
            requestedScopes: [
              AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
              AppleAuthentication.AppleAuthenticationScope.EMAIL,
            ],
          });
        } catch (err: unknown) {
          if (getErrorCode(err) === 'ERR_CANCELED') {
            return;
          }
          throw err;
        }

        if (!credential.identityToken) {
          throw new Error('No identity token returned from Apple');
        }

        const { error } = await supabase.auth.signInWithIdToken({
          provider: 'apple',
          token: credential.identityToken,
          nonce: (() => {
            const nonceValue = (credential as unknown as { nonce?: unknown }).nonce;
            return typeof nonceValue === 'string' ? nonceValue : undefined;
          })(),
        });

        if (error) {
          log.warn('Apple sign-in failed', { message: error.message });
          throw error;
        }
      },
      signOut: async () => {
        const supabase = getSupabaseClient();
        const { error } = await supabase.auth.signOut();
        if (error) {
          captureException(error, { scope: 'auth', op: 'signOut' });
        }
      },
    };
  }, [isReady, session, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used within <AuthProvider>');
  }
  return value;
}
