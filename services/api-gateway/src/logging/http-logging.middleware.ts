import { AsyncLocalStorage } from 'node:async_hooks';
import type { RequestHandler } from 'express';
import type { Logger } from '@caloriesort/logging';

export function httpLoggingMiddleware(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const start = performance.now();
    const method = req.method;
    const path = req.path.replace(/(\/users\/)(?!me(?:\/|$))[^/]+/g, '$1:id');
    const url = `http://api-gateway:${req.socket.localPort}${path.startsWith('/') ? path : '/'}`;

    // The socket may emit close outside the request's async context.
    res.once('close', AsyncLocalStorage.bind(() => {
      const details = { method, url, durationMs: Math.round(performance.now() - start) };
      if (res.writableFinished) {
        logger.request('HTTP request completed', { ...details, statusCode: res.statusCode });
      } else {
        logger.warn('HTTP connection closed before completion', details);
      }
    }));
    next();
  };
}
