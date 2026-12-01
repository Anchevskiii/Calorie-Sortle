import { All, Controller, NotFoundException, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ProxyService } from './proxy.service';
import { matchGatewayRoute } from './route-table';

@Controller('api')
export class ProxyController {
  constructor(private readonly proxy: ProxyService) {}

  @All('*path')
  async handle(@Req() req: Request, @Res() res: Response): Promise<void> {
    const queryIndex = req.originalUrl.indexOf('?');
    const pathname = queryIndex >= 0 ? req.originalUrl.slice(0, queryIndex) : req.originalUrl;
    const queryString = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';

    const match = matchGatewayRoute(req.method, pathname);
    if (!match) {
      throw new NotFoundException(`Route not found: ${req.method} ${pathname}`);
    }

    const result = await this.proxy.forward(
      match.service,
      `${match.targetPath}${queryString}`,
      req.method,
      req.body,
      {},
    );

    if (result.contentType) {
      res.setHeader('Content-Type', result.contentType);
    }
    res.status(result.status).send(result.bodyText);
  }
}
