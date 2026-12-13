import { Type, type Static } from 'typebox';
import Value from 'typebox/value';

// The same rules as docs/log-entry.schema.json, the format every service publishes (shared package @caloriesort/logging).
const Uuid = Type.String({ pattern: '^[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$' });
const LogEntrySchema = Type.Object(
  {
    timestamp: Type.String({ pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]+)?Z$' }),
    level: Type.Union([Type.Literal('INFO'), Type.Literal('WARN'), Type.Literal('ERROR')]),
    correlationId: Uuid,
    service: Type.Union(
      ['api-gateway', 'account', 'leaderboard', 'game-engine', 'food-catalog', 'admin'].map((s) => Type.Literal(s)),
    ),
    message: Type.String({ minLength: 1 }),
    method: Type.Optional(Type.String({ pattern: '^[A-Z]+$' })),
    url: Type.Optional(Type.String({ pattern: '^https?://[^\\s?#@/]+(/[^\\s?#]*)?$' })),
    statusCode: Type.Optional(Type.Integer({ minimum: 100, maximum: 599 })),
    durationMs: Type.Optional(Type.Number({ minimum: 0 })),
  },
  { additionalProperties: false },
);

export type LogEntry = Static<typeof LogEntrySchema>;

/**
 * Reads one message from the queue. Returns null when it is not a valid log entry:
 * not JSON, not in the agreed format, or its correlation ID differs from the AMQP property.
 */
export function readLogEntry(body: string, amqpCorrelationId: unknown): LogEntry | null {
  let entry: unknown;
  try {
    entry = JSON.parse(body);
  } catch {
    return null;
  }
  if (!Value.Check(LogEntrySchema, entry)) return null;
  // A log of an HTTP call has both method and url; a log without a request (e.g. start-up) has neither.
  if ((entry.method === undefined) !== (entry.url === undefined)) return null;
  if (entry.statusCode !== undefined && entry.method === undefined) return null;
  if (entry.correlationId !== amqpCorrelationId) return null;
  return entry;
}
