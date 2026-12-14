import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AdminService } from '../../dist/admin/admin.service.js';

function createMockDeps() {
  const auditEntries: Array<Record<string, unknown>> = [];
  const requests: Array<{ method: string; url: string; body?: unknown }> = [];
  const logs: Array<{ level: 'info' | 'warn' | 'error'; message: string }> = [];

  const mockPrisma = {
    auditLog: {
      count: async () => auditEntries.length,
      findMany: async () => auditEntries,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const entry = { id: 'audit-1', createdAt: new Date(), ...data };
        auditEntries.push(entry);
        return entry;
      },
    },
  };

  const mockClient = {
    request: async (options: { method: string; url: string; body?: unknown }) => {
      requests.push(options);
      if (options.method === 'POST' && options.url.endsWith('/foods')) return { id: 99 };
      if (options.url.endsWith('/users')) return { total: 5 };
      if (options.url.endsWith('/foods')) return { items: [{ id: 1 }, { id: 2 }], total: 2 };
      if (options.url.endsWith('/stats/global')) throw new Error('down');
      return { ok: true };
    },
  };

  const mockLogger = {
    info: (message: string) => logs.push({ level: 'info', message }),
    warn: (message: string) => logs.push({ level: 'warn', message }),
    error: (message: string) => logs.push({ level: 'error', message }),
  };

  const service = new AdminService(mockPrisma as never, mockClient as never, mockLogger as never);
  return { service, auditEntries, requests, logs };
}

describe('AdminService', () => {
  it('aggregates dashboard counts and degrades gracefully on unreachable service', async () => {
    const { service, logs } = createMockDeps();
    const dashboard = await service.getDashboard();

    assert.equal(dashboard.usersCount, 5);
    assert.equal(dashboard.foodsCount, 2);
    assert.equal(dashboard.gamesCount, null);
    assert.deepEqual(dashboard.warnings, ['leaderboard unreachable']);
    assert.deepEqual(logs, [{ level: 'warn', message: 'Dashboard count unavailable for leaderboard' }]);
  });

  it('calls food-catalog and records audit log on createFood', async () => {
    const { service, auditEntries, requests, logs } = createMockDeps();
    await service.createFood('admin-1', {
      nameSl: 'Jabolko',
      categoryKey: 'fruit',
      calories: 52,
      protein: 0.3,
      fat: 0.2,
      sugar: 10.4,
      fiber: 2.4,
    });

    assert.equal(requests.length, 1);
    assert.equal(requests[0].method, 'POST');
    assert.match(requests[0].url, /\/foods$/);
    assert.equal(auditEntries.length, 1);
    assert.equal(auditEntries[0].action, 'FOOD_CREATE');
    assert.equal(auditEntries[0].targetId, '99');
    assert.deepEqual(logs, [{ level: 'info', message: 'Food created' }]);
  });

  it('calls account and records audit log on deleteUser', async () => {
    const { service, auditEntries, requests } = createMockDeps();
    await service.deleteUser('admin-1', 'user-42');

    assert.equal(requests[0].method, 'DELETE');
    assert.match(requests[0].url, /\/users\/user-42$/);
    assert.equal(auditEntries[0].action, 'USER_DELETE');
    assert.equal(auditEntries[0].targetService, 'account');
    assert.equal(auditEntries[0].targetId, 'user-42');
  });

  it('forwards only isBanned to account while keeping reason in audit log', async () => {
    const { service, auditEntries, requests } = createMockDeps();
    await service.updateUserStatus('admin-1', 'user-42', {
      isBanned: true,
      reason: 'Spam',
    });

    assert.equal(requests[0].method, 'PUT');
    assert.deepEqual(requests[0].body, { isBanned: true });
    assert.deepEqual(auditEntries[0].payload, { isBanned: true, reason: 'Spam' });
  });

  it('calls food-catalog /usda/search with encoded params and does not record audit log', async () => {
    const { service, auditEntries, requests } = createMockDeps();
    await service.searchUsda({ q: 'green apple', page: 2, pageSize: 10 });

    assert.equal(requests.length, 1);
    assert.equal(requests[0].method, 'GET');
    assert.match(requests[0].url, /\/usda\/search\?q=green\+apple&page=2&pageSize=10$/);
    assert.equal(auditEntries.length, 0);
  });

  it('calls food-catalog /categories and does not record audit log', async () => {
    const { service, auditEntries, requests } = createMockDeps();
    await service.getCategories();

    assert.equal(requests.length, 1);
    assert.equal(requests[0].method, 'GET');
    assert.match(requests[0].url, /\/categories$/);
    assert.equal(auditEntries.length, 0);
  });
});
