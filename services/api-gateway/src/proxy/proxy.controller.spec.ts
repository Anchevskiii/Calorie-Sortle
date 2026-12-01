import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ProxyController } from '../../dist/proxy/proxy.controller.js';
import type { VerifiedUser } from '../../dist/auth/jwt-verifier.service.js';

function createMockRequest(opts: {
  method: string;
  originalUrl: string;
  headers?: Record<string, string>;
  body?: unknown;
}): Request {
  const normalizedHeaders = Object.fromEntries(
    Object.entries(opts.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]),
  );
  return {
    method: opts.method,
    originalUrl: opts.originalUrl,
    body: opts.body,
    header(name: string) {
      return normalizedHeaders[name.toLowerCase()];
    },
  } as unknown as Request;
}

function createMockResponse() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let sentBody: unknown;
  let ended = false;

  const res = {
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
      return res;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    send(body: unknown) {
      sentBody = body;
      return res;
    },
    end() {
      ended = true;
      return res;
    },
  } as unknown as Response;

  return {
    res,
    getStatus: () => statusCode,
    getHeaders: () => headers,
    getBody: () => sentBody,
    isEnded: () => ended,
  };
}

describe('ProxyController', () => {
  function createController(user: VerifiedUser | null) {
    const forwardedCalls: Array<{
      service: string;
      path: string;
      method: string;
      headers: Record<string, string>;
    }> = [];

    const proxyService = {
      async forward(
        service: string,
        path: string,
        method: string,
        _body: unknown,
        headers: Record<string, string>,
      ) {
        forwardedCalls.push({ service, path, method, headers });
        if (method === 'DELETE') {
          return { status: 204, contentType: null, bodyText: '' };
        }
        return {
          status: 200,
          contentType: 'application/json',
          bodyText: JSON.stringify({ ok: true }),
        };
      },
    };

    const jwtVerifier = {
      async verifyBearerHeader() {
        return user;
      },
    };

    const userSync = {
      async ensureSynced(u: VerifiedUser) {
        return { username: u.username };
      },
    };

    const controller = new ProxyController(
      proxyService as never,
      jwtVerifier as never,
      userSync as never,
    );

    return { controller, forwardedCalls };
  }

  it('rejects unknown or internal routes with 404', async () => {
    const { controller } = createController(null);
    const req = createMockRequest({ method: 'GET', originalUrl: '/api/foods/sample' });
    const mockRes = createMockResponse();

    await assert.rejects(() => controller.handle(req, mockRes.res), NotFoundException);
  });

  it('rejects unauthenticated requests to player and admin routes with 401', async () => {
    const { controller } = createController(null);
    const req = createMockRequest({ method: 'GET', originalUrl: '/api/users/me' });
    const mockRes = createMockResponse();

    await assert.rejects(() => controller.handle(req, mockRes.res), UnauthorizedException);
  });

  it('rejects non-admin users on admin routes with 403', async () => {
    const { controller } = createController({
      id: 'user-1',
      email: 'ana@example.com',
      username: 'ana',
      role: 'player',
    });
    const req = createMockRequest({ method: 'GET', originalUrl: '/api/admin/dashboard' });
    const mockRes = createMockResponse();

    await assert.rejects(() => controller.handle(req, mockRes.res), ForbiddenException);
  });

  it('blocks player from reading another player stats (IDOR) and allows own stats', async () => {
    const { controller, forwardedCalls } = createController({
      id: 'user-1',
      email: 'ana@example.com',
      username: 'ana',
      role: 'player',
    });

    const otherReq = createMockRequest({
      method: 'GET',
      originalUrl: '/api/stats/users/user-2/history',
    });
    await assert.rejects(
      () => controller.handle(otherReq, createMockResponse().res),
      ForbiddenException,
    );

    const ownReq = createMockRequest({
      method: 'GET',
      originalUrl: '/api/stats/users/user-1/history',
    });
    const ownRes = createMockResponse();
    await controller.handle(ownReq, ownRes.res);

    assert.equal(ownRes.getStatus(), 200);
    assert.equal(forwardedCalls[0]?.headers['x-user-id'], 'user-1');
  });

  it('forwards valid guest id header on game routes and handles 204 without body', async () => {
    const { controller, forwardedCalls } = createController(null);
    const req = createMockRequest({
      method: 'DELETE',
      originalUrl: '/api/games/game-1',
      headers: { 'x-guest-id': 'guest-12345678' },
    });
    const mockRes = createMockResponse();

    await controller.handle(req, mockRes.res);

    assert.equal(forwardedCalls[0]?.headers['x-user-id'], 'guest-12345678');
    assert.equal(forwardedCalls[0]?.headers['x-user-role'], 'guest');
    assert.equal(mockRes.getStatus(), 204);
    assert.equal(mockRes.isEnded(), true);
  });
});
