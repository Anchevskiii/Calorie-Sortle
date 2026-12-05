import axios, { AxiosError } from 'axios';
import { ApiErrorPayload } from '@/interfaces/common.interface';

export function extractApiErrorMessage(
  error: AxiosError<ApiErrorPayload> | Error | string | null | undefined,
): string {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const payload = error.response?.data;
    if (payload?.message) {
      return Array.isArray(payload.message) ? payload.message.join(', ') : payload.message;
    }
    if (error.response?.status === 401) {
      return 'Seja je potekla ali žeton ni veljaven. Prijavite se znova.';
    }
    if (error.response?.status === 403) {
      return 'Nimate dovoljenja za to dejanje.';
    }
    if (error.response?.status === 502 || error.response?.status === 504) {
      return 'Storitev trenutno ni dosegljiva.';
    }
    if (!error.response) {
      return 'Povezava s strežnikom ni uspela.';
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string' && error.length > 0) {
    return error;
  }
  return 'Prišlo je do nepričakovane napake.';
}
