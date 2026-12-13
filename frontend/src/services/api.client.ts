import axios, { AxiosError } from 'axios';
import { toast } from 'sonner';
import { ApiErrorPayload } from '@/interfaces/common.interface';
import { supabase } from '@/services/supabase.client';
import { extractApiErrorMessage } from '@/utils/error';

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const GUEST_STORAGE_KEY = 'caloriesort_guest_id';

function getOrCreateGuestId(): string {
  const existing = localStorage.getItem(GUEST_STORAGE_KEY);
  if (existing) return existing;
  const generated = `guest-${crypto.randomUUID()}`;
  localStorage.setItem(GUEST_STORAGE_KEY, generated);
  return generated;
}

apiClient.interceptors.request.use(async (config) => {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      return config;
    }
  }
  config.headers['X-Guest-Id'] = getOrCreateGuestId();
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorPayload>) => {
    const skipToast = (error.config as { skipErrorToast?: boolean } | undefined)?.skipErrorToast;
    if (!skipToast) {
      toast.error(extractApiErrorMessage(error));
    }

    if (error.response?.status === 401) {
      unauthorizedHandler?.();
    }

    return Promise.reject(error);
  },
);
