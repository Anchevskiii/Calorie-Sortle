import {
  createParamDecorator,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiUnauthorizedResponse } from '@nestjs/swagger';
import type { Request } from 'express';

export interface CurrentUserInfo {
  id: string;
  username: string;
}

type RequestWithUser = Request & { user?: CurrentUserInfo };

/**
 * Who is playing (D11). In assignment 2 the API Gateway sets the headers `X-User-Id` and
 * `X-User-Name` (it removes them from browser requests, so only trusted services can set them).
 * In assignment 3 only this guard changes: it will read `sub` and the name from the JWT instead.
 */
@Injectable()
export class UserGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const id = request.header('x-user-id')?.trim();
    const rawName = request.header('x-user-name')?.trim();
    if (!id || !rawName || id.length > 64) {
      throw new UnauthorizedException('Missing player: headers X-User-Id and X-User-Name are required');
    }

    let username: string;
    try {
      // URL-encoded, because HTTP headers cannot carry letters such as "č" directly.
      username = decodeURIComponent(rawName);
    } catch {
      throw new UnauthorizedException('X-User-Name must be URL-encoded');
    }
    if (username.length > 50) throw new UnauthorizedException('X-User-Name is too long');

    request.user = { id, username };
    return true;
  }
}

/** Player endpoints: guard + OpenAPI documentation of the headers. */
export function PlayerEndpoint() {
  return applyDecorators(
    UseGuards(UserGuard),
    ApiHeader({ name: 'X-User-Id', required: true, description: 'Player ID (set by the API Gateway, later from the JWT)' }),
    ApiHeader({ name: 'X-User-Name', required: true, description: 'Player name, URL-encoded (set by the API Gateway)' }),
    ApiUnauthorizedResponse({ description: 'Player headers are missing' }),
  );
}

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): CurrentUserInfo => {
  const user = context.switchToHttp().getRequest<RequestWithUser>().user;
  if (!user) throw new UnauthorizedException();
  return user;
});
