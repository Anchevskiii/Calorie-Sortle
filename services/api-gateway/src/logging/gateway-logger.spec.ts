import assert from 'node:assert/strict';
import { it } from 'node:test';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../dist/app.module.js';
import { GatewayLogger } from '../../dist/logging/gateway-logger.js';

it('shares one local logger and closes it with the Nest application', async (t) => {
  const env = process.env;
  process.env = { ...env };
  t.after(() => { process.env = env; });
  for (const key of ['RABBITMQ_HOST', 'RABBITMQ_PORT', 'RABBITMQ_USER', 'RABBITMQ_PASSWORD']) {
    delete process.env[key];
  }
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false, abortOnError: false });
  const logger = app.get(GatewayLogger);
  const output = t.mock.method(console, 'log', () => {});
  const close = t.mock.method(logger, 'close');
  try {
    assert.equal(app.get(GatewayLogger), logger);
    logger.info('Test event');
    const entry = JSON.parse(output.mock.calls[0].arguments[0]);
    assert.equal(entry.service, 'api-gateway');
    assert.equal(entry.message, 'Test event');
    assert.equal(entry.level, 'INFO');
  } finally {
    await app.close();
  }
  assert.equal(close.mock.callCount(), 1);
});
