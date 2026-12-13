import { describe, expect, it } from 'vitest';
import { readLogEntry } from './log-entry.js';

const correlationId = '550e8400-e29b-41d4-a716-446655440000';
// The example from docs/08-logger-service.md: a log of the API Gateway about one HTTP request.
const httpLog = {
  timestamp: '2026-12-13T10:25:32.797Z',
  level: 'INFO',
  service: 'api-gateway',
  correlationId,
  message: 'HTTP request completed',
  method: 'GET',
  url: 'http://api-gateway:3000/health',
  statusCode: 200,
  durationMs: 3,
};

const read = (entry: object, amqpCorrelationId: unknown = correlationId) =>
  readLogEntry(JSON.stringify(entry), amqpCorrelationId);

describe('readLogEntry', () => {
  it('reads a log of an HTTP request', () => {
    expect(read(httpLog)).toEqual(httpLog);
  });

  it('reads a log without a request, e.g. the start-up log', () => {
    const { method, url, statusCode, durationMs, ...startUp } = httpLog;
    expect(read({ ...startUp, message: 'Service started' })).toEqual({ ...startUp, message: 'Service started' });
  });

  it('rejects a body that is not JSON', () => {
    expect(readLogEntry('2026-12-13 10:25:32,797 INFO http://x Correlation: 1 [x] - text', correlationId)).toBeNull();
  });

  it('rejects a log that does not follow the schema', () => {
    expect(read({ ...httpLog, level: 'DEBUG' })).toBeNull();
    expect(read({ ...httpLog, service: 'unknown' })).toBeNull();
    expect(read({ ...httpLog, timestamp: '2026-12-13 10:25:32' })).toBeNull();
    expect(read({ ...httpLog, password: 'secret' })).toBeNull(); // no extra fields
    const { message, ...withoutMessage } = httpLog;
    expect(read(withoutMessage)).toBeNull();
  });

  it('rejects HTTP fields that do not belong together', () => {
    const { method, ...urlOnly } = httpLog;
    expect(read(urlOnly)).toBeNull();
    const { method: m, url, ...statusOnly } = httpLog;
    expect(read(statusOnly)).toBeNull();
  });

  it('rejects a log whose correlation ID differs from the AMQP property', () => {
    expect(read(httpLog, '00000000-0000-0000-0000-000000000000')).toBeNull();
    expect(readLogEntry(JSON.stringify(httpLog), undefined)).toBeNull(); // the property is missing
  });
});
