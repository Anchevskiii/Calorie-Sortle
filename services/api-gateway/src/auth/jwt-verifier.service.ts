import { Injectable, UnauthorizedException } from '@nestjs/common';

export interface VerifiedUser {
  id: string;
  email: string;
  username: string;
  role: 'player' | 'admin';
}

interface SupabaseJwtPayload {
  sub?: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
}

@Injectable()
export class JwtVerifierService {
  private jwksPromise: Promise<unknown> | null = null;

  async verifyBearerHeader(authHeader: string | undefined): Promise<VerifiedUser | null> {
    if (!authHeader) return null;
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match) {
      throw new UnauthorizedException('Neveljavna oblika glave Authorization.');
    }
    return this.verifyToken(match[1]);
  }

  async verifyToken(token: string): Promise<VerifiedUser> {
    const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
    const jwtSecret = process.env.SUPABASE_JWT_SECRET;

    if (!supabaseUrl && !jwtSecret) {
      throw new UnauthorizedException('Preverjanje žetonov JWT na Gatewayu ni konfigurirano.');
    }

    const jose = await import('jose');

    try {
      let payload: SupabaseJwtPayload;

      if (jwtSecret) {
        const key = new TextEncoder().encode(jwtSecret);
        const verified = await jose.jwtVerify(token, key, {
          algorithms: ['HS256'],
        });
        payload = verified.payload as SupabaseJwtPayload;
      } else {
        if (!this.jwksPromise) {
          const jwksUrl = new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`);
          this.jwksPromise = Promise.resolve(jose.createRemoteJWKSet(jwksUrl));
        }
        const jwks = (await this.jwksPromise) as ReturnType<typeof jose.createRemoteJWKSet>;
        const verified = await jose.jwtVerify(token, jwks, {
          issuer: `${supabaseUrl}/auth/v1`,
        });
        payload = verified.payload as SupabaseJwtPayload;
      }

      if (!payload.sub) {
        throw new UnauthorizedException('Žeton JWT ne vsebuje identifikatorja uporabnika.');
      }

      const email = typeof payload.email === 'string' ? payload.email : `${payload.sub}@supabase.local`;
      const meta = payload.user_metadata ?? {};
      const rawUsername = (
        (typeof meta.username === 'string' && meta.username) ||
        (typeof meta.full_name === 'string' && meta.full_name) ||
        (typeof meta.name === 'string' && meta.name) ||
        email.split('@')[0] ||
        'Igralec'
      ).trim();

      const appMeta = payload.app_metadata ?? {};
      const role = appMeta.role === 'admin' ? 'admin' : 'player';

      return {
        id: payload.sub,
        email,
        username: (rawUsername || 'Igralec').slice(0, 30),
        role,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('Neveljaven ali potekel žeton JWT.');
    }
  }
}
