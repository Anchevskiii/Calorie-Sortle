import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { SignJWT } from 'jose';
import { JwtVerifierService } from '../../dist/auth/jwt-verifier.service.js';

describe('JwtVerifierService', () => {
  const originalSecret = process.env.SUPABASE_JWT_SECRET;
  const originalUrl = process.env.SUPABASE_URL;

  afterEach(() => {
    process.env.SUPABASE_JWT_SECRET = originalSecret;
    process.env.SUPABASE_URL = originalUrl;
  });

  it('verifies a valid HS256 JWT and extracts player metadata', async () => {
    const secret = 'test-super-secret-key-at-least-32-chars';
    process.env.SUPABASE_JWT_SECRET = secret;
    delete process.env.SUPABASE_URL;

    const token = await new SignJWT({
      email: 'ana@example.com',
      user_metadata: { username: 'ana' },
      app_metadata: { role: 'admin' },
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('00000000-0000-4000-8000-000000000001')
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(secret));

    const verifier = new JwtVerifierService();
    const user = await verifier.verifyBearerHeader(`Bearer ${token}`);

    assert.equal(user?.id, '00000000-0000-4000-8000-000000000001');
    assert.equal(user?.username, 'ana');
    assert.equal(user?.role, 'admin');
  });

  it('rejects expired or tampered tokens', async () => {
    const secret = 'test-super-secret-key-at-least-32-chars';
    process.env.SUPABASE_JWT_SECRET = secret;
    const verifier = new JwtVerifierService();

    await assert.rejects(() => verifier.verifyBearerHeader('Bearer invalid.token.here'));
  });
});
