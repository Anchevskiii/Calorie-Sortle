import { CORRELATION_HEADER, currentCorrelationId } from '@caloriesort/logging';
import {
  BadGatewayException,
  GatewayTimeoutException,
  HttpException,
  Injectable,
} from '@nestjs/common';

export interface DownstreamRequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  url: string;
  body?: unknown;
  headers?: Record<string, string>;
}

@Injectable()
export class ServiceClient {
  private readonly timeoutMs = Number(process.env.HTTP_TIMEOUT_MS ?? 5000);

  async request<T = unknown>(options: DownstreamRequestOptions): Promise<T> {
    const correlationId = currentCorrelationId();
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(correlationId ? { [CORRELATION_HEADER]: correlationId } : {}),
      ...options.headers,
    };

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    let response: Response;
    try {
      response = await fetch(options.url, {
        method: options.method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new GatewayTimeoutException(`Downstream service timed out: ${options.url}`);
      }
      throw new BadGatewayException(`Downstream service unavailable: ${options.url}`);
    }

    const text = await response.text();
    const parsed = text ? this.tryParseJson(text) : undefined;

    if (!response.ok) {
      if (response.status >= 500) {
        throw new BadGatewayException('Downstream service failed to process the request');
      }
      const message =
        typeof parsed === 'object' && parsed !== null && 'message' in parsed
          ? String((parsed as { message: unknown }).message)
          : `Downstream service returned ${response.status}`;
      throw new HttpException(message, response.status);
    }

    return parsed as T;
  }

  private tryParseJson(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
}
