import { Test } from '@nestjs/testing';
import { CORRELATION_HEADER, Logger, type LogEntry } from '@caloriesort/logging';
import { AccountLogger } from '../logging/account-logger';
import { createHash } from 'node:crypto';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AuthController } from './auth.controller';
import { InvitationsController } from './invitations.controller';
import { InvitationsRepository } from './invitations.repository';
import { InvitationsService } from './invitations.service';
import { PasswordHasher } from './password-hasher';
import { UsersController } from './users.controller';
import { UsersRepository } from './users.repository';
import { UsersService } from './users.service';
import type { PublicUser, UserRecord } from './user.types';
import { setupApp } from '../setup-app';

const userId = '00000000-0000-4000-8000-000000000001';

describe('Account API', () => {
  const entries: LogEntry[] = [];
  const logger = new Logger('account', {
    async publish(entry) { entries.push(entry); },
    async close() {},
  });
  let app: INestApplication;
  let createUser: Mock<UsersRepository['create']>;
  let findPublicProfile: Mock<UsersRepository['findPublicProfile']>;
  let listUsers: Mock<UsersRepository['list']>;
  let updateProfile: Mock<UsersRepository['updateProfile']>;
  let setStatus: Mock<UsersRepository['setStatus']>;
  let deleteUser: Mock<UsersRepository['delete']>;
  let createWithInvitation: Mock<UsersRepository['createWithInvitation']>;
  let createInvitation: Mock<InvitationsRepository['create']>;
  let revokeInvitation: Mock<InvitationsRepository['revoke']>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController, InvitationsController, UsersController],
      providers: [
        { provide: AccountLogger, useValue: logger },
        PasswordHasher,
        UsersService,
        InvitationsService,
        { provide: UsersRepository, useValue: {} },
        { provide: InvitationsRepository, useValue: {} },
      ],
    }).compile();

    app = module.createNestApplication();
    setupApp(app);
    await app.init();
  });

  beforeEach(() => {
    entries.length = 0;
    createUser = vi.fn<UsersRepository['create']>();
    findPublicProfile = vi.fn<UsersRepository['findPublicProfile']>();
    listUsers = vi.fn<UsersRepository['list']>();
    updateProfile = vi.fn<UsersRepository['updateProfile']>();
    setStatus = vi.fn<UsersRepository['setStatus']>();
    deleteUser = vi.fn<UsersRepository['delete']>();
    createWithInvitation = vi.fn<UsersRepository['createWithInvitation']>();
    createInvitation = vi.fn<InvitationsRepository['create']>();
    revokeInvitation = vi.fn<InvitationsRepository['revoke']>();

    const repository = app.get(UsersRepository);
    repository.create = createUser;
    repository.findPublicProfile = findPublicProfile;
    repository.list = listUsers;
    repository.updateProfile = updateProfile;
    repository.setStatus = setStatus;
    repository.delete = deleteUser;
    repository.createWithInvitation = createWithInvitation;

    const invitations = app.get(InvitationsRepository);
    invitations.create = createInvitation;
    invitations.revoke = revokeInvitation;
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates an account with a password hash and returns only public fields', async () => {
    createUser.mockImplementation(async (user) => ({
      id: user.id,
      username: user.username,
      email: user.email,
      role: 'player',
      created_at: new Date('2026-01-01T00:00:00Z'),
      is_banned: false,
    }));

    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ username: 'ana', email: 'ANA@example.com', password: 'secure-pass-123' })
      .expect(201);

    expect(response.body).toEqual({ id: expect.any(String), username: 'ana' });
    expect(response.body).not.toHaveProperty('email');
    expect(response.body).not.toHaveProperty('password');
    const storedUser = createUser.mock.calls[0]?.[0];
    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        username: 'ana',
        email: 'ana@example.com',
        passwordHash: expect.stringMatching(/^scrypt\$/),
      }),
    );
    expect(storedUser?.passwordHash).not.toBe('secure-pass-123');
    const correlationId = response.headers['x-correlation-id'];
    expect(correlationId).toBeTruthy();
    expect(entries).toMatchObject([
      { service: 'account', message: 'Account registered', correlationId },
      { service: 'account', statusCode: 201, method: 'POST', level: 'INFO', correlationId },
    ]);
    expect(JSON.stringify(entries)).not.toMatch(/secure-pass-123|example.com|scrypt/);
  });

  it('rejects duplicate usernames or emails with 409', async () => {
    createUser.mockRejectedValue({ code: '23505' });

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ username: 'ana', email: 'ana@example.com', password: 'secure-pass-123' })
      .expect(409);
  });

  it('consumes an optional invitation only as part of successful registration', async () => {
    createWithInvitation.mockImplementation(async (user) => ({
      id: user.id,
      username: user.username,
      email: user.email,
      role: 'player',
      created_at: new Date('2026-01-01T00:00:00Z'),
      is_banned: false,
    }));

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        username: 'bor',
        email: 'bor@example.com',
        password: 'secure-pass-123',
        invitationCode: 'B8yWP5cHjN9v1kZt7sF3QmX2aR6dL0pK',
      })
      .expect(201);

    expect(createWithInvitation).toHaveBeenCalledWith(
      expect.objectContaining({ username: 'bor' }),
      createHash('sha256')
        .update('B8yWP5cHjN9v1kZt7sF3QmX2aR6dL0pK')
        .digest('hex'),
    );
    expect(createUser).not.toHaveBeenCalled();
  });

  it('rejects an unavailable invitation code without creating an account', async () => {
    createWithInvitation.mockResolvedValue(null);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        username: 'bor',
        email: 'bor@example.com',
        password: 'secure-pass-123',
        invitationCode: 'B8yWP5cHjN9v1kZt7sF3QmX2aR6dL0pK',
      })
      .expect(409);

    expect(createUser).not.toHaveBeenCalled();
  });

  it('creates a one-time invitation and only stores its hash', async () => {
    createInvitation.mockImplementation(async (id) => ({
      id,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    }));

    const response = await request(app.getHttpServer())
      .post('/invitations')
      .expect(201);

    expect(response.body).toMatchObject({
      id: expect.any(String),
      code: expect.stringMatching(/^[A-Za-z0-9_-]{32}$/),
    });
    expect(createInvitation).toHaveBeenCalledWith(
      response.body.id,
      expect.stringMatching(/^[0-9a-f]{64}$/),
    );
    expect(JSON.stringify(entries)).not.toContain(response.body.code);
  });

  it('revokes an invitation and reports missing or unavailable invitations', async () => {
    revokeInvitation
      .mockResolvedValueOnce({ status: 'revoked' })
      .mockResolvedValueOnce({ status: 'not-found' })
      .mockResolvedValueOnce({ status: 'unavailable' });

    await request(app.getHttpServer())
      .delete(`/invitations/${userId}`)
      .expect(204);
    await request(app.getHttpServer())
      .delete('/invitations/00000000-0000-4000-8000-000000000002')
      .expect(404);
    await request(app.getHttpServer())
      .delete('/invitations/00000000-0000-4000-8000-000000000003')
      .expect(409);
  });

  it('validates input and rejects unknown registration fields', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        username: 'a',
        email: 'not-an-email',
        password: 'short',
        role: 'admin',
      })
      .expect(400);

    expect(createUser).not.toHaveBeenCalled();
  });

  it('returns only the public profile and maps missing users to 404', async () => {
    const profile: PublicUser = { id: userId, username: 'ana' };
    findPublicProfile.mockResolvedValueOnce(profile).mockResolvedValueOnce(null);

    const response = await request(app.getHttpServer()).get(`/users/${userId}`).expect(200);
    expect(response.body).toEqual(profile);

    await request(app.getHttpServer()).get('/users/not-a-uuid').expect(400);
    await request(app.getHttpServer())
      .get('/users/00000000-0000-4000-8000-000000000002')
      .expect(404);
  });

  it('updates profile and status, and deletes an existing user', async () => {
    const managedUser: UserRecord = {
      id: userId,
      username: 'ana',
      email: 'ana@example.com',
      role: 'player',
      created_at: new Date('2026-01-01T00:00:00Z'),
      is_banned: false,
    };
    updateProfile.mockResolvedValue(managedUser);
    setStatus.mockResolvedValue({ ...managedUser, is_banned: true });
    deleteUser.mockResolvedValue(true);

    await request(app.getHttpServer())
      .put(`/users/${userId}/profile`)
      .send({ username: 'ana', email: 'ana@example.com' })
      .expect(200);
    await request(app.getHttpServer())
      .put(`/users/${userId}/status`)
      .send({ isBanned: true })
      .expect(200);
    await request(app.getHttpServer()).delete(`/users/${userId}`).expect(204);
  });

  it('lists users with bounded pagination', async () => {
    listUsers.mockResolvedValue({ items: [], total: 0 });

    const response = await request(app.getHttpServer())
      .get('/users?limit=20&offset=0')
      .expect(200);

    expect(response.body).toEqual({ items: [], total: 0 });
    expect(listUsers).toHaveBeenCalledWith(20, 0);
    await request(app.getHttpServer()).get('/users?limit=1000').expect(400);
  });

  it('keeps the gateway correlation ID on errors and logs only the route template', async () => {
    const id = '550e8400-e29b-41d4-a716-446655440000';
    findPublicProfile.mockResolvedValueOnce(null);
    await request(app.getHttpServer())
      .get(`/users/${userId}?key=secret`)
      .set(CORRELATION_HEADER, id)
      .set('Authorization', 'Bearer secret')
      .expect(CORRELATION_HEADER, id)
      .expect(404);
    expect(entries).toMatchObject([{
      correlationId: id, service: 'account', level: 'WARN', statusCode: 404,
      method: 'GET', url: expect.stringMatching(/^http:\/\/account:\d+\/users\/:id$/),
      durationMs: expect.any(Number),
    }]);
    expect(JSON.stringify(entries)).not.toContain('secret');
  });

  it('replaces an invalid ID even when validation fails', async () => {
    const response = await request(app.getHttpServer()).get('/users/private-value')
      .set(CORRELATION_HEADER, 'invalid').expect(400);
    const id = response.headers['x-correlation-id'];
    expect(id).toMatch(/^[a-f0-9-]{36}$/);
    expect(entries).toMatchObject([{ correlationId: id, statusCode: 400, level: 'WARN' }]);
    expect(JSON.stringify(entries)).not.toContain('private-value');
  });

  it('publishes the implemented routes in OpenAPI', async () => {
    const response = await request(app.getHttpServer()).get('/openapi.json').expect(200);

    expect(response.body.paths).toHaveProperty('/auth/register');
    expect(response.body.paths).toHaveProperty('/invitations');
    expect(response.body.paths).toHaveProperty('/invitations/{id}');
    expect(response.body.paths).toHaveProperty('/users');
    expect(response.body.paths).toHaveProperty('/users/{id}');
    expect(response.body.paths).toHaveProperty('/users/{id}/profile');
    expect(response.body.paths).toHaveProperty('/users/{id}/status');
    expect(response.body.paths['/users/{id}'].get.parameters).toContainEqual(
      expect.objectContaining({ name: CORRELATION_HEADER, in: 'header', required: false }),
    );
  });
});
