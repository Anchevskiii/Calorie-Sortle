import axios, { AxiosError } from 'axios';
import { toast } from 'sonner';
import { supabase } from '@/services/supabaseClient';

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function extractApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{ message?: string | string[] }>;
    const payload = axiosError.response?.data;
    if (payload?.message) {
      return Array.isArray(payload.message) ? payload.message.join(', ') : payload.message;
    }
    if (axiosError.response?.status === 401) {
      return 'Seja je potekla ali žeton ni veljaven. Prijavite se znova.';
    }
    if (axiosError.response?.status === 403) {
      return 'Nimate dovoljenja za to dejanje.';
    }
    if (axiosError.response?.status === 502 || axiosError.response?.status === 504) {
      return 'Storitev trenutno ni dosegljiva.';
    }
    if (!axiosError.response) {
      return 'Povezava s strežnikom ni uspela.';
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Prišlo je do nepričakovane napake.';
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const message = extractApiErrorMessage(error);
    toast.error(message);

    if (axios.isAxiosError(error) && error.response?.status === 401) {
      unauthorizedHandler?.();
    }

    return Promise.reject(error);
  },
);
