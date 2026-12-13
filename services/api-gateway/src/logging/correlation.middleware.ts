import { CORRELATION_HEADER, withCorrelation } from '@caloriesort/logging';
import type { NextFunction, Request, Response } from 'express';

export function correlationMiddleware(req: Request, res: Response, next: NextFunction) {
  withCorrelation(req.get(CORRELATION_HEADER), (id) => {
    res.setHeader(CORRELATION_HEADER, id);
    next();
  });
}
