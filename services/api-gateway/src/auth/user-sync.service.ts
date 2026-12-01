import { ForbiddenException, Injectable } from '@nestjs/common';
import { VerifiedUser } from './jwt-verifier.service';

interface CachedSyncState {
  expiresAt: number;
  isBanned: boolean;
  username: string;
}

@Injectable()
export class UserSyncService {
  private readonly accountUrl = (process.env.ACCOUNT_URL ?? 'http://account:3000').replace(
    /\/$/,
    '',
  );
  private readonly cacheTtlMs = 60_000;
  private readonly cache = new Map<string, CachedSyncState>();

  async ensureSynced(user: VerifiedUser): Promise<{ username: string }> {
    const cached = this.cache.get(user.id);
    if (cached && cached.expiresAt > Date.now()) {
      if (cached.isBanned) {
        throw new ForbiddenException('User account is banned');
      }
      return { username: cached.username };
    }

    try {
      const response = await fetch(`${this.accountUrl}/users/${encodeURIComponent(user.id)}/sync`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          username: user.username,
          email: user.email,
          role: user.role,
        }),
        signal: AbortSignal.timeout(3000),
      });

      if (response.ok) {
        const data = (await response.json()) as { isBanned?: boolean; username?: string };
        const isBanned = Boolean(data.isBanned);
        const syncedUsername = data.username ?? user.username;
        this.cache.set(user.id, {
          expiresAt: Date.now() + this.cacheTtlMs,
          isBanned,
          username: syncedUsername,
        });
        if (isBanned) {
          throw new ForbiddenException('User account is banned');
        }
        return { username: syncedUsername };
      }
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw error;
      }
      // Graceful degradation if account service is temporarily unreachable
    }

    return { username: user.username };
  }
}
