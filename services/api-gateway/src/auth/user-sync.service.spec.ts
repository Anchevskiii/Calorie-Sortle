import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
  BadGatewayException,
  ForbiddenException,
  GatewayTimeoutException,
} from '@nestjs/common';
import { UserSyncService } from '../../dist/auth/user-sync.service.js';
import type { VerifiedUser } from '../../dist/auth/jwt-verifier.service.js';

const baseUser: VerifiedUser = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'ana@example.com',
  username: 'ana',
  role: 'player',
};

describe('UserSyncService', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('syncs user with account service and caches result', async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response(JSON.stringify({ isBanned: false, username: 'ana_db' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const service = new UserSyncService();
    const first = await service.ensureSynced(baseUser);
    const second = await service.ensureSynced(baseUser);

    assert.equal(first.username, 'ana_db');
    assert.equal(second.username, 'ana_db');
    assert.equal(calls, 1);
  });

  it('rejects banned users with ForbiddenException', async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ isBanned: true, username: 'ana' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    const service = new UserSyncService();
    await assert.rejects(() => service.ensureSynced(baseUser), ForbiddenException);
    await assert.rejects(() => service.ensureSynced(baseUser), ForbiddenException);
  });

  it('fails closed with BadGatewayException when account returns non-ok status', async () => {
    globalThis.fetch = (async () => new Response('error', { status: 500 })) as typeof fetch;

    const service = new UserSyncService();
    await assert.rejects(() => service.ensureSynced(baseUser), BadGatewayException);
  });

  it('fails closed with GatewayTimeoutException on timeout', async () => {
    globalThis.fetch = (async () => {
      const err = new Error('timed out');
      err.name = 'TimeoutError';
      throw err;
    }) as typeof fetch;

    const service = new UserSyncService();
    await assert.rejects(() => service.ensureSynced(baseUser), GatewayTimeoutException);
  });
});
