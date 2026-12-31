import { AsyncLocalStorage } from 'node:async_hooks';
import { CORRELATION_HEADER, withCorrelation, type Logger } from '@caloriesort/logging';
import type { RequestHandler } from 'express';

/**
 * Wraps each incoming HTTP request in a correlation context, echoes X-Correlation-ID
 * on the response, and emits a structured request log when the connection closes.
 */
export function httpLoggingMiddleware(logger: Logger): RequestHandler {
  return (req, res, next) => {
    withCorrelation(req.get(CORRELATION_HEADER), (id) => {
      const start = performance.now();
      res.setHeader(CORRELATION_HEADER, id);
      res.once(
        'close',
        AsyncLocalStorage.bind(() => {
          // Only use registered route templates. Raw paths may contain personal or sensitive data.
          const path = typeof req.route?.path === 'string' ? req.route.path : '/unmatched';
          const port = req.socket?.localPort ?? Number(process.env.PORT ?? 3005);
          const details = {
            method: req.method,
            url: `http://admin:${port}${path}`,
            durationMs: Math.round(performance.now() - start),
          };
          if (res.writableFinished) {
            logger.request('HTTP request completed', { ...details, statusCode: res.statusCode });
          } else {
            logger.warn('HTTP connection closed before completion', details);
          }
        }),
      );
      next();
    });
  };
}
