import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AdminService } from '../../dist/admin/admin.service.js';

function createMockDeps() {
  const auditEntries: Array<Record<string, unknown>> = [];
  const requests: Array<{ method: string; url: string; body?: unknown }> = [];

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
      if (options.url.endsWith('/foods')) return [{ id: 1 }, { id: 2 }];
      if (options.url.endsWith('/stats/global')) throw new Error('down');
      return { ok: true };
    },
  };

  const service = new AdminService(mockPrisma as never, mockClient as never);
  return { service, auditEntries, requests };
}

describe('AdminService', () => {
  it('aggregates dashboard counts and degrades gracefully on unreachable service', async () => {
    const { service } = createMockDeps();
    const dashboard = await service.getDashboard();

    assert.equal(dashboard.usersCount, 5);
    assert.equal(dashboard.foodsCount, 2);
    assert.equal(dashboard.gamesCount, null);
    assert.deepEqual(dashboard.warnings, ['leaderboard unreachable']);
  });

  it('calls food-catalog and records audit log on createFood', async () => {
    const { service, auditEntries, requests } = createMockDeps();
    await service.createFood('admin-1', {
      name: 'Apple',
      nameSl: 'Jabolko',
      category: 'Sadje',
      calories: 52,
      fiber: 2.4,
      water: 85.6,
      protein: 0.3,
      sugar: 10.4,
    });

    assert.equal(requests.length, 1);
    assert.equal(requests[0].method, 'POST');
    assert.match(requests[0].url, /\/foods$/);
    assert.equal(auditEntries.length, 1);
    assert.equal(auditEntries[0].action, 'FOOD_CREATE');
    assert.equal(auditEntries[0].targetId, '99');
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
});
