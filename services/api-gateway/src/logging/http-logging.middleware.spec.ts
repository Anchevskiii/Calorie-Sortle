import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { it } from 'node:test';
import { CORRELATION_HEADER, Logger, type LogEntry } from '@caloriesort/logging';
import type { Request, Response } from 'express';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../dist/app.module.js';
import { correlationMiddleware } from '../../dist/logging/correlation.middleware.js';
import { httpLoggingMiddleware } from '../../dist/logging/http-logging.middleware.js';
import { ProxyService } from '../../dist/proxy/proxy.service.js';

it('logs a premature close with the request ID and no assumed status', async (t) => {
  const entries: LogEntry[] = [];
  const logger = new Logger('api-gateway', {
    async publish(entry) { entries.push(entry); },
    async close() {},
  });
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  t.after(() => app.close());
  app.use(correlationMiddleware);
  app.use(httpLoggingMiddleware(logger));
  app.use((_req: Request, res: Response) => res.destroy());
  await app.listen(0, '127.0.0.1');
  const id = randomUUID();
  await assert.rejects(fetch(await app.getUrl(), { headers: { [CORRELATION_HEADER]: id } }));
  assert.equal(entries.length, 1);
  assert.equal(entries[0].level, 'WARN');
  assert.equal(entries[0].correlationId, id);
  assert.equal(entries[0].statusCode, undefined);
});

it('logs each HTTP outcome once with the response ID and no credentials or request data', async (t) => {
  const entries: LogEntry[] = [];
  const logger = new Logger('api-gateway', {
    async publish(entry) { entries.push(entry); },
    async close() {},
  });
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  t.after(() => app.close());
  app.use(correlationMiddleware);
  app.use(httpLoggingMiddleware(logger));
  t.mock.method(app.get(ProxyService), 'forward', async () => ({
    status: 503, contentType: 'text/plain', bodyText: 'secret response',
  }));
  await app.listen(0, '127.0.0.1');
  const url = await app.getUrl();
  const cases = [
    ['/health', 200, 'INFO'],
    ['/api/users/me', 401, 'WARN'],
    ['/api/missing', 404, 'WARN'],
    ['/api/users/secret', 503, 'ERROR'],
  ] as const;
  await Promise.all(cases.map(async ([path, status, level]) => {
    const id = randomUUID();
    const response = await fetch(url + path + '?key=secret', {
      headers: { [CORRELATION_HEADER]: id, Cookie: 'session=secret' },
    });
    await response.text();
    assert.equal(response.status, status);
    assert.equal(response.headers.get(CORRELATION_HEADER), id);
    const entry = entries.find(item => item.correlationId === id);
    assert.ok(entry);
    assert.equal(entry.method, 'GET');
    assert.equal(entry.statusCode, status);
    assert.equal(entry.level, level);
    assert.equal(entry.url, `http://api-gateway:${new URL(url).port}${path.replace('secret', ':id')}`);
    assert.ok(typeof entry.durationMs === 'number' && entry.durationMs >= 0);
  }));
  assert.equal(entries.length, cases.length);
  assert.ok(!JSON.stringify(entries).includes('secret'));
});
