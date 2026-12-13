import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { it } from 'node:test';
import { CORRELATION_HEADER, currentCorrelationId } from '@caloriesort/logging';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../dist/app.module.js';
import { correlationMiddleware } from '../../dist/logging/correlation.middleware.js';
import { JwtVerifierService } from '../../dist/auth/jwt-verifier.service.js';

it('uses the same ID for account sync and forwarding, then a fresh ID on a cache hit', async (t) => {
  const calls: unknown[] = [];
  const account = createServer((req, res) => {
    calls.push([req.method, req.url, req.headers[CORRELATION_HEADER.toLowerCase()]]);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ username: 'ana', isBanned: false }));
  });
  account.listen(0, '127.0.0.1');
  await once(account, 'listening');
  t.after(() => { account.close(); });
  const address = account.address();
  assert.ok(address && typeof address !== 'string');
  const env = process.env;
  process.env = { ...env, ACCOUNT_URL: `http://127.0.0.1:${address.port}` };
  t.after(() => { process.env = env; });

  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  t.after(() => app.close());
  app.use(correlationMiddleware);
  const userId = randomUUID();
  t.mock.method(app.get(JwtVerifierService), 'verifyBearerHeader', async () => ({
    id: userId, username: 'ana', email: 'ana@example.com', role: 'player',
  }));
  await app.listen(0, '127.0.0.1');
  const url = await app.getUrl() + '/api/users/me';
  const id = randomUUID();
  const first = await fetch(url, { headers: { [CORRELATION_HEADER]: id } });
  assert.equal(first.status, 200);
  assert.equal(first.headers.get(CORRELATION_HEADER), id);
  const second = await fetch(url, { headers: { [CORRELATION_HEADER]: 'invalid' } });
  assert.equal(second.status, 200);
  const replacement = second.headers.get(CORRELATION_HEADER);
  assert.ok(replacement && replacement !== id && replacement !== 'invalid');
  assert.deepEqual(calls, [
    ['PUT', `/users/${userId}/sync`, id],
    ['GET', `/users/${userId}`, id],
    ['GET', `/users/${userId}`, replacement],
  ]);
});

it('preserves the request ID through async authentication and error responses', async (t) => {
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  t.after(() => app.close());
  app.use(correlationMiddleware);
  const seen = new Set<string | undefined>();
  t.mock.method(app.get(JwtVerifierService), 'verifyBearerHeader', async () => {
    await Promise.resolve();
    seen.add(currentCorrelationId());
    return null;
  });
  await app.listen(0, '127.0.0.1');
  const url = await app.getUrl();
  const ids = [randomUUID(), randomUUID()];
  await Promise.all(ids.map(async id => {
    const response = await fetch(url + '/api/users/me', { headers: { 'x-correlation-id': id } });
    assert.equal(response.status, 401);
    assert.equal(response.headers.get(CORRELATION_HEADER), id);
  }));
  assert.deepEqual(seen, new Set(ids));

  const generated = new Set<string>();
  for (const values of [[], ['bad'], ids]) {
    const headers = new Headers();
    for (const value of values) headers.append(CORRELATION_HEADER, value);
    const response = await fetch(url + '/health', { headers });
    assert.equal(response.status, 200);
    const id = response.headers.get(CORRELATION_HEADER);
    assert.ok(id);
    assert.match(id, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
    assert.ok(!ids.some(value => value === id));
    generated.add(id);
  }
  assert.equal(generated.size, 3);
});
