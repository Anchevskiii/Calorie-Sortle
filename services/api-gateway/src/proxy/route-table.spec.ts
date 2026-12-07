import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { matchGatewayRoute } from '../../dist/proxy/route-table.js';

describe('matchGatewayRoute', () => {
  it('routes public food catalog paths and blocks internal /foods/sample', () => {
    const foods = matchGatewayRoute('GET', '/api/foods');
    assert.equal(foods?.service, 'food-catalog');
    assert.equal(foods?.targetPath, '/foods');

    const sample = matchGatewayRoute('GET', '/api/foods/sample');
    assert.equal(sample, null);
  });

  it('blocks internal account deletion from public gateway', () => {
    const del = matchGatewayRoute('DELETE', '/api/users/123');
    assert.equal(del, null);
  });

  it('rewrites /api/users/me for authenticated user', () => {
    const me = matchGatewayRoute('GET', '/api/users/me', 'user-1');
    assert.equal(me?.service, 'account');
    assert.equal(me?.targetPath, '/users/user-1');

    const delMe = matchGatewayRoute('DELETE', '/api/users/me', 'user-1');
    assert.equal(delMe?.service, 'account');
    assert.equal(delMe?.access, 'player');
    assert.equal(delMe?.targetPath, '/users/user-1');
  });

  it('routes admin endpoints with admin access level', () => {
    const adminDash = matchGatewayRoute('GET', '/api/admin/dashboard');
    assert.equal(adminDash?.service, 'admin');
    assert.equal(adminDash?.access, 'admin');
  });

  it('extracts ownerUserId for player stats endpoints', () => {
    const stats = matchGatewayRoute('GET', '/api/stats/users/user-42/history');
    assert.equal(stats?.service, 'leaderboard');
    assert.equal(stats?.access, 'player');
    assert.equal(stats?.ownerUserId, 'user-42');
  });

  it('routes admin USDA search and categories to admin service with admin access', () => {
    const usdaSearch = matchGatewayRoute('GET', '/api/admin/usda/search');
    assert.equal(usdaSearch?.service, 'admin');
    assert.equal(usdaSearch?.access, 'admin');
    assert.equal(usdaSearch?.targetPath, '/admin/usda/search');

    const categories = matchGatewayRoute('GET', '/api/admin/categories');
    assert.equal(categories?.service, 'admin');
    assert.equal(categories?.access, 'admin');
    assert.equal(categories?.targetPath, '/admin/categories');
  });
});
