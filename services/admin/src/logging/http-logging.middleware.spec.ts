import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { describe, it } from 'node:test';
import { CORRELATION_HEADER, Logger, type LogEntry } from '@caloriesort/logging';
import { httpLoggingMiddleware } from '../../dist/logging/http-logging.middleware.js';

describe('httpLoggingMiddleware', () => {
  it('preserves valid X-Correlation-ID and logs completed HTTP request', async () => {
    const entries: Array<{ entry: LogEntry; messageId: string }> = [];
    const logger = new Logger('admin', {
      async publish(entry, messageId) {
        entries.push({ entry, messageId });
      },
      async close() {},
    });

    const correlationId = '550e8400-e29b-41d4-a716-446655440000';
    const responseHeaders = new Map<string, string>();
    const req = {
      method: 'GET',
      route: { path: '/admin/dashboard' },
      socket: { localPort: 3000 },
      get: (name: string) => (name === CORRELATION_HEADER ? correlationId : undefined),
    };
    const res = Object.assign(new EventEmitter(), {
      statusCode: 200,
      writableFinished: true,
      setHeader: (name: string, value: string) => {
        responseHeaders.set(name, value);
      },
    });

    const middleware = httpLoggingMiddleware(logger);
    middleware(req as never, res as never, () => {
      res.emit('close');
    });

    await logger.close();

    assert.equal(responseHeaders.get(CORRELATION_HEADER), correlationId);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].entry.service, 'admin');
    assert.equal(entries[0].entry.level, 'INFO');
    assert.equal(entries[0].entry.correlationId, correlationId);
    assert.equal(entries[0].entry.method, 'GET');
    assert.equal(entries[0].entry.url, 'http://admin:3000/admin/dashboard');
    assert.equal(entries[0].entry.statusCode, 200);
  });

  it('logs warning when connection closes before response finishes', async () => {
    const entries: LogEntry[] = [];
    const logger = new Logger('admin', {
      async publish(entry) {
        entries.push(entry);
      },
      async close() {},
    });

    const responseHeaders = new Map<string, string>();
    const req = {
      method: 'POST',
      route: { path: '/admin/foods' },
      socket: { localPort: 3000 },
      get: () => undefined,
    };
    const res = Object.assign(new EventEmitter(), {
      statusCode: 200,
      writableFinished: false,
      setHeader: (name: string, value: string) => {
        responseHeaders.set(name, value);
      },
    });

    const middleware = httpLoggingMiddleware(logger);
    middleware(req as never, res as never, () => {
      res.emit('close');
    });

    await logger.close();

    assert.match(responseHeaders.get(CORRELATION_HEADER) ?? '', /^[\da-f-]{36}$/i);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].level, 'WARN');
    assert.equal(entries[0].message, 'HTTP connection closed before completion');
    assert.equal(entries[0].statusCode, undefined);
  });
});
