import { CORRELATION_HEADER, currentCorrelationId } from '@caloriesort/logging';

export function correlationHeaders(): Record<string, string> {
  const id = currentCorrelationId();
  return id ? { [CORRELATION_HEADER]: id } : {};
}
