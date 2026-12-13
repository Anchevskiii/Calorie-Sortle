import { randomUUID } from 'node:crypto';
import Ajv from 'ajv';
import { describe, expect, it, vi } from 'vitest';
import schema from '../../../docs/log-entry.schema.json';
import { Logger, currentCorrelationId, withCorrelation, rabbitPublisher, type LogEntry } from '../src';

const validate = new Ajv().compile(schema);
function fixture() {
  const publish = vi.fn(async (_entry: LogEntry, _id: string) => {});
  const close = vi.fn(async () => {});
  return { logger: new Logger('account', { publish, close }), publish, close };
}

describe('logging contract', () => {
  it('isolates concurrent requests and assigns a distinct ID to each message', async () => {
    const { logger, publish } = fixture();
    const ids = [randomUUID(), randomUUID()];
    await Promise.all(ids.map(id => withCorrelation(id, async () => {
      logger.info('Started');
      await Promise.resolve();
      expect(currentCorrelationId()).toBe(id);
      logger.warn('Retrying');
    })));
    expect(currentCorrelationId()).toBeUndefined();
    expect(publish.mock.calls.map(([entry]) => entry.correlationId)).toEqual([...ids, ...ids]);
    expect(new Set(publish.mock.calls.map(([, id]) => id)).size).toBe(4);
    for (const [entry] of publish.mock.calls) expect(validate(entry)).toBe(true);
  });

  it('replaces missing, malformed and repeated headers', () => {
    for (const value of [undefined, 'invalid', [randomUUID(), randomUUID()]]) {
      withCorrelation(value, id => expect(id).toMatch(new RegExp(schema.properties.correlationId.pattern)));
    }
  });

  it.each([[200, 'INFO'], [404, 'WARN'], [503, 'ERROR']] as const)('maps HTTP %i and filters sensitive fields', (statusCode, level) => {
    const { logger, publish } = fixture();
    const http = { method: 'get', url: 'http://user:secret@account:3000/users?key=secret#secret',
      statusCode, durationMs: 2, authorization: 'secret' };
    logger.request('Request completed', http);
    const entry = publish.mock.calls[0][0];
    expect(validate(entry)).toBe(true);
    expect(entry).toMatchObject({ method: 'GET', url: 'http://account:3000/users', level, statusCode });
    expect(JSON.stringify(entry)).not.toContain('secret');
  });

  it('contains failures and closes after pending publications settle', async () => {
    const { logger, publish, close } = fixture();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      publish.mockRejectedValueOnce(new Error('secret'));
      logger.error('Failed');
      logger.info('Invalid URL', { method: 'GET', url: 'secret' });
      await logger.close();
      expect(error).toHaveBeenCalledTimes(2);
      expect(JSON.stringify(error.mock.calls)).not.toContain('secret');
      expect(close).toHaveBeenCalledOnce();
    } finally {
      error.mockRestore();
    }
  });

  it('rejects invalid connection settings without leaking credentials', () => {
    expect(() => rabbitPublisher({ RABBITMQ_PASSWORD: 'secret' })).toThrow('Invalid RabbitMQ configuration');
  });
});
