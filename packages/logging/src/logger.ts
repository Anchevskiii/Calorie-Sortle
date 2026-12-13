import { randomUUID } from 'node:crypto';
import { currentCorrelationId } from './correlation';
import { rabbitPublisher, type LogPublisher } from './rabbitmq';

export type Service = 'api-gateway' | 'account' | 'leaderboard' | 'game-engine' | 'food-catalog' | 'admin';
export interface HttpDetails {
  method: string;
  url: string;
  statusCode?: number;
  durationMs?: number;
}

export interface LogEntry extends Partial<HttpDetails> {
  service: Service;
  level: 'INFO' | 'WARN' | 'ERROR';
  timestamp: string;
  correlationId: string;
  message: string;
}

function httpFields(http: HttpDetails): HttpDetails {
  const { method, url, statusCode, durationMs } = http;
  const parsed = new URL(url);
  if (!['http:', 'https:'].includes(parsed.protocol) || !/^[a-z]+$/i.test(method)
    || (statusCode !== undefined && (!Number.isInteger(statusCode) || statusCode < 100 || statusCode > 599))
    || (durationMs !== undefined && (!Number.isFinite(durationMs) || durationMs < 0))) {
    throw new Error('Invalid HTTP log fields');
  }
  return { method: method.toUpperCase(), url: parsed.origin + parsed.pathname, statusCode, durationMs };
}

export class Logger {
  private readonly pending = new Set<Promise<void>>();
  private closed = false;

  constructor(private readonly service: Service, private readonly publisher: LogPublisher = rabbitPublisher()) {}

  info(message: string, http?: HttpDetails) { this.write('INFO', message, http); }
  warn(message: string, http?: HttpDetails) { this.write('WARN', message, http); }
  error(message: string, http?: HttpDetails) { this.write('ERROR', message, http); }

  request(message: string, http: HttpDetails & { statusCode: number }) {
    const level = http.statusCode >= 500 ? 'ERROR' : http.statusCode >= 400 ? 'WARN' : 'INFO';
    this.write(level, message, http);
  }

  private write(level: LogEntry['level'], message: string, http?: HttpDetails) {
    const correlationId = currentCorrelationId() ?? randomUUID();
    const failed = () => console.error('Log publication failed', this.service, level, correlationId);
    // Bound the in-memory backlog even when the broker is offline.
    if (this.closed || this.pending.size >= 1000 || !message.trim()) return failed();
    try {
      const entry: LogEntry = {
        service: this.service, level, message, correlationId,
        timestamp: new Date().toISOString(),
        ...(http && httpFields(http)),
      };
      const task = this.publisher.publish(entry, randomUUID()).catch(failed);
      this.pending.add(task);
      void task.then(() => this.pending.delete(task));
    } catch {
      failed();
    }
  }

  async close() {
    this.closed = true;
    await Promise.all(this.pending);
    await this.publisher.close();
  }
}
