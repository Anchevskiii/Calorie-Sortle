import {
  BadGatewayException,
  GatewayTimeoutException,
  Injectable,
} from '@nestjs/common';
import { correlationHeaders } from '../logging/correlation-headers';
import { ServiceKey } from './route-table';

export interface ProxyForwardResult {
  status: number;
  contentType: string | null;
  bodyText: string;
}

@Injectable()
export class ProxyService {
  private readonly timeoutMs = Number(process.env.HTTP_TIMEOUT_MS ?? 8000);

  private readonly serviceUrls: Record<ServiceKey, string> = {
    account: process.env.ACCOUNT_URL ?? 'http://account:3000',
    'food-catalog': process.env.FOOD_CATALOG_URL ?? 'http://food-catalog:3000',
    'game-engine': process.env.GAME_ENGINE_URL ?? 'http://game-engine:3000',
    leaderboard: process.env.LEADERBOARD_URL ?? 'http://leaderboard:3000',
    admin: process.env.ADMIN_URL ?? 'http://admin:3000',
  };

  async forward(
    service: ServiceKey,
    targetPathWithQuery: string,
    method: string,
    body: unknown,
    forwardedHeaders: Record<string, string>,
  ): Promise<ProxyForwardResult> {
    const baseUrl = this.serviceUrls[service].replace(/\/$/, '');
    const targetUrl = `${baseUrl}${targetPathWithQuery}`;

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...forwardedHeaders,
      ...correlationHeaders(),
    };

    const hasBody = method !== 'GET' && method !== 'HEAD' && body !== undefined && body !== null;
    if (hasBody) {
      headers['Content-Type'] = 'application/json';
    }

    let response: Response;
    try {
      response = await fetch(targetUrl, {
        method,
        headers,
        body: hasBody ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new GatewayTimeoutException(`Storitev se ni odzvala pravočasno: ${service}`);
      }
      throw new BadGatewayException(`Storitev ni dosegljiva: ${service}`);
    }

    return {
      status: response.status,
      contentType: response.headers.get('content-type'),
      bodyText: await response.text(),
    };
  }
}
