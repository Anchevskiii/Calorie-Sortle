import { AsyncLocalStorage } from 'node:async_hooks';
import { CORRELATION_HEADER, withCorrelation, type Logger } from '@caloriesort/logging';
import type { RequestHandler } from 'express';

export function httpLoggingMiddleware(logger: Logger): RequestHandler {
  return (req, res, next) => {
    withCorrelation(req.get(CORRELATION_HEADER), id => {
      const start = performance.now();
      res.setHeader(CORRELATION_HEADER, id);
      res.once('close', AsyncLocalStorage.bind(() => {
        // Only use registered route templates. Raw paths may contain personal data.
        const path = typeof req.route?.path === 'string' ? req.route.path : '/unmatched';
        const details = {
          method: req.method,
          url: `http://leaderboard:${req.socket.localPort}${path}`,
          durationMs: Math.round(performance.now() - start),
        };
        if (res.writableFinished) {
          logger.request('HTTP request completed', { ...details, statusCode: res.statusCode });
        } else {
          logger.warn('HTTP connection closed before completion', details);
        }
      }));
      next();
    });
  };
}
