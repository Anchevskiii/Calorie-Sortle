import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

export const CORRELATION_HEADER = 'X-Correlation-ID';
const context = new AsyncLocalStorage<string>();
const uuid = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

export function withCorrelation<T>(
  header: string | string[] | undefined,
  run: (id: string) => T,
): T {
  const id = typeof header === 'string' && uuid.test(header) ? header : randomUUID();
  return context.run(id, run, id);
}

export function currentCorrelationId(): string | undefined {
  return context.getStore();
}
