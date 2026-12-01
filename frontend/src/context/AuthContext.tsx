import { User } from '@supabase/supabase-js';
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AuthUser, LoginPayload, RegisterPayload } from '@/interfaces/auth.interface';
import { setUnauthorizedHandler } from '@/services/api.client';
import { authService } from '@/services/auth.service';
import { isSupabaseConfigured, supabase } from '@/services/supabase.client';
import { UserRole } from '@/types/auth.type';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthConfigured: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapSupabaseUser(sbUser: User | null): AuthUser | null {
  if (!sbUser) return null;
  const role: UserRole = sbUser.app_metadata?.role === 'admin' ? 'admin' : 'player';
  const username =
    (sbUser.user_metadata?.username as string | undefined) ??
    (sbUser.user_metadata?.full_name as string | undefined) ??
    (sbUser.user_metadata?.name as string | undefined) ??
    sbUser.email?.split('@')[0] ??
    'Igralec';

  return {
    id: sbUser.id,
    username,
    email: sbUser.email,
    role,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const syncedUserIdRef = useRef<string | null>(null);

  const logout = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    syncedUserIdRef.current = null;
    setUser(null);
  }, []);

  const syncAccount = useCallback(
    async (mapped: AuthUser | null) => {
      if (!mapped) {
        syncedUserIdRef.current = null;
        return;
      }
      if (syncedUserIdRef.current === mapped.id) return;
      syncedUserIdRef.current = mapped.id;
      try {
        await authService.getMe();
      } catch {
        // Banned/401/network toast is handled by apiClient interceptor
      }
    },
    [],
  );

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void logout();
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  useEffect(() => {
    if (!supabase) return;

    void supabase.auth.getSession().then(({ data }) => {
      const mapped = mapSupabaseUser(data.session?.user ?? null);
      setUser(mapped);
      void syncAccount(mapped);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      const mapped = mapSupabaseUser(session?.user ?? null);
      setUser(mapped);
      void syncAccount(mapped);
    });

    return () => {
      subscription.subscription.unsubscribe();
    };
  }, [syncAccount]);

  const login = useCallback(async (payload: LoginPayload) => {
    if (!supabase) {
      toast.error('Supabase Auth še ni konfiguriran.');
      throw new Error('Supabase Auth not configured');
    }
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: payload.email,
        password: payload.password,
      });
      if (error) {
        toast.error(error.message);
        throw error;
      }
      setUser(mapSupabaseUser(data.user));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    if (!supabase) {
      toast.error('Supabase Auth še ni konfiguriran.');
      throw new Error('Supabase Auth not configured');
    }
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (error) {
        toast.error(error.message);
        throw error;
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    if (!supabase) {
      toast.error('Supabase Auth še ni konfiguriran.');
      throw new Error('Supabase Auth not configured');
    }
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: payload.email,
        password: payload.password,
        options: {
          data: { username: payload.username },
        },
      });
      if (error) {
        toast.error(error.message);
        throw error;
      }
      if (data.session) {
        setUser(mapSupabaseUser(data.user));
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthConfigured: isSupabaseConfigured,
        login,
        loginWithGoogle,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
