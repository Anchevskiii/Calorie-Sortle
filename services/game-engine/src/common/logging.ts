import { CORRELATION_HEADER, currentCorrelationId, Logger, withCorrelation } from '@caloriesort/logging';
import { Injectable, type NestMiddleware, type OnApplicationShutdown } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/**
 * Publishes the logs of this service to RabbitMQ (shared package, reads RABBITMQ_HOST, _PORT, _USER and _PASSWORD).
 * If RabbitMQ is down, the service keeps working and the package keeps reconnecting. Tests replace it with a fake.
 */
@Injectable()
export class AppLogger extends Logger implements OnApplicationShutdown {
  constructor() {
    super('game-engine');
  }

  /** Waits for logs that are still being published. */
  onApplicationShutdown() {
    return this.close();
  }
}

/**
 * For every request: keeps the correlation ID from the X-Correlation-ID header if it is a valid UUID
 * (the Gateway sends it), otherwise creates a new one, and returns it in the response header.
 * The rest of the request runs with this ID, so calls to other services can pass it on (`correlationHeader`).
 * When the response is sent, the request is logged (the Docker health check on /health is not).
 */
@Injectable()
export class RequestLogging implements NestMiddleware {
  constructor(private readonly logger: AppLogger) {}

  use(req: Request, res: Response, next: NextFunction) {
    withCorrelation(req.get(CORRELATION_HEADER), (id) => {
      res.setHeader(CORRELATION_HEADER, id);
      const start = performance.now();
      res.once('finish', () => {
        if (req.originalUrl.split('?')[0] === '/health') return;
        withCorrelation(id, () =>
          this.logger.request('HTTP request completed', {
            method: req.method,
            url: `http://${req.get('host')}${req.originalUrl}`, // the logger drops the query string
            statusCode: res.statusCode,
            durationMs: Math.round(performance.now() - start),
          }),
        );
      });
      next();
    });
  }
}

/** The X-Correlation-ID header for a call to another service, so its logs share the ID of the current request. */
export function correlationHeader(): Record<string, string> {
  const id = currentCorrelationId();
  return id ? { [CORRELATION_HEADER]: id } : {};
}
