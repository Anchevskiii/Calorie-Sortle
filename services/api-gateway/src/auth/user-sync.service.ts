import {
  BadGatewayException,
  ForbiddenException,
  GatewayTimeoutException,
  Injectable,
} from '@nestjs/common';
import { correlationHeaders } from '../logging/correlation-headers';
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
  private readonly maxCacheEntries = 1000;
  private readonly cache = new Map<string, CachedSyncState>();

  async ensureSynced(user: VerifiedUser): Promise<{ username: string }> {
    const now = Date.now();
    const cached = this.cache.get(user.id);
    if (cached && cached.expiresAt > now) {
      if (cached.isBanned) {
        throw new ForbiddenException('Uporabniški račun je blokiran.');
      }
      return { username: cached.username };
    }

    let response: Response;
    try {
      response = await fetch(`${this.accountUrl}/users/${encodeURIComponent(user.id)}/sync`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...correlationHeaders(),
        },
        body: JSON.stringify({
          username: user.username,
          email: user.email,
          role: user.role,
        }),
        signal: AbortSignal.timeout(3000),
      });
    } catch (error) {
      if (cached?.isBanned) {
        throw new ForbiddenException('Uporabniški račun je blokiran.');
      }
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new GatewayTimeoutException('Storitev Account se ni odzvala pravočasno.');
      }
      throw new BadGatewayException('Storitev Account trenutno ni dosegljiva.');
    }

    if (!response.ok) {
      if (cached?.isBanned) {
        throw new ForbiddenException('Uporabniški račun je blokiran.');
      }
      throw new BadGatewayException('Sinhronizacija uporabnika s storitvijo Account ni uspela.');
    }

    const data = (await response.json()) as { isBanned?: boolean; username?: string };
    const isBanned = Boolean(data.isBanned);
    const syncedUsername = data.username ?? user.username;

    this.evictExpiredIfNeeded(now);
    this.cache.set(user.id, {
      expiresAt: now + this.cacheTtlMs,
      isBanned,
      username: syncedUsername,
    });

    if (isBanned) {
      throw new ForbiddenException('Uporabniški račun je blokiran.');
    }

    return { username: syncedUsername };
  }

  private evictExpiredIfNeeded(now: number): void {
    if (this.cache.size < this.maxCacheEntries) {
      return;
    }
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt <= now) {
        this.cache.delete(key);
      }
    }
    if (this.cache.size >= this.maxCacheEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) {
        this.cache.delete(oldestKey);
      }
    }
  }
}
