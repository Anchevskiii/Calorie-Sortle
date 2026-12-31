import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CORRELATION_HEADER, withCorrelation } from '@caloriesort/logging';
import { ServiceClient } from '../../dist/clients/service-client.js';

describe('ServiceClient', () => {
  it('forwards X-Correlation-ID from active correlation context', async () => {
    const originalFetch = globalThis.fetch;
    let capturedHeaders: Record<string, string> | undefined;

    globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      capturedHeaders = init?.headers as Record<string, string>;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    try {
      const client = new ServiceClient();
      const correlationId = '550e8400-e29b-41d4-a716-446655440000';

      await withCorrelation(correlationId, () =>
        client.request({ method: 'GET', url: 'http://food-catalog:3000/categories' }),
      );

      assert.equal(capturedHeaders?.[CORRELATION_HEADER], correlationId);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
