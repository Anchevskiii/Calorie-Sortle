import { randomUUID } from 'node:crypto';
import {
  All,
  Controller,
  ForbiddenException,
  NotFoundException,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { JwtVerifierService, VerifiedUser } from '../auth/jwt-verifier.service';
import { UserSyncService } from '../auth/user-sync.service';
import { ProxyService } from './proxy.service';
import { matchGatewayRoute } from './route-table';

@Controller('api')
export class ProxyController {
  constructor(
    private readonly proxy: ProxyService,
    private readonly jwtVerifier: JwtVerifierService,
    private readonly userSync: UserSyncService,
  ) {}

  @All('*path')
  async handle(@Req() req: Request, @Res() res: Response): Promise<void> {
    const queryIndex = req.originalUrl.indexOf('?');
    const pathname = queryIndex >= 0 ? req.originalUrl.slice(0, queryIndex) : req.originalUrl;
    const queryString = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';

    const matchInitial = matchGatewayRoute(req.method, pathname);
    if (!matchInitial) {
      throw new NotFoundException(`Route not found: ${req.method} ${pathname}`);
    }

    const user: VerifiedUser | null = await this.jwtVerifier.verifyBearerHeader(
      req.header('authorization'),
    );

    if ((matchInitial.access === 'player' || matchInitial.access === 'admin') && !user) {
      throw new UnauthorizedException('Authentication required');
    }

    if (matchInitial.access === 'admin' && user?.role !== 'admin') {
      throw new ForbiddenException('Admin role required');
    }

    const match = matchGatewayRoute(req.method, pathname, user?.id) ?? matchInitial;

    const forwardedHeaders: Record<string, string> = {};
    if (user) {
      const synced = await this.userSync.ensureSynced(user);
      forwardedHeaders['x-user-id'] = user.id;
      forwardedHeaders['x-user-name'] = encodeURIComponent(synced.username);
      forwardedHeaders['x-user-role'] = user.role;
    } else if (match.access === 'guest_or_player') {
      const guestId = this.resolveGuestId(req.header('x-guest-id'));
      forwardedHeaders['x-user-id'] = guestId;
      forwardedHeaders['x-user-name'] = encodeURIComponent('Gost');
      forwardedHeaders['x-user-role'] = 'guest';
    }

    const result = await this.proxy.forward(
      match.service,
      `${match.targetPath}${queryString}`,
      req.method,
      req.body,
      forwardedHeaders,
    );

    if (result.contentType) {
      res.setHeader('Content-Type', result.contentType);
    }
    res.status(result.status).send(result.bodyText);
  }

  private resolveGuestId(rawHeader: string | undefined): string {
    if (rawHeader && /^guest-[a-zA-Z0-9-]{8,50}$/.test(rawHeader.trim())) {
      return rawHeader.trim();
    }
    return `guest-${randomUUID()}`;
  }
}
