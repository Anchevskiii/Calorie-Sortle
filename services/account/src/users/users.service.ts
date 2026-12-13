import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { AccountLogger } from '../logging/account-logger';
import { PasswordHasher } from './password-hasher';
import { UsersRepository } from './users.repository';
import type { PublicUser, UserRecord } from './user.types';

interface RegisterUserInput {
  username: string;
  email: string;
  password: string;
  invitationCode?: string;
}

interface UpdateProfileInput {
  username: string;
  email: string;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === '23505'
  );
}

function toManagedUser(user: UserRecord) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    createdAt: user.created_at,
    isBanned: user.is_banned,
  };
}

@Injectable()
export class UsersService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly logger: AccountLogger,
  ) {}

  async register(input: RegisterUserInput): Promise<PublicUser> {
    const username = input.username.trim();
    const email = input.email.trim().toLowerCase();
    const passwordHash = await this.passwordHasher.hash(input.password);

    try {
      const newUser = {
        id: randomUUID(),
        username,
        email,
        passwordHash,
      };
      const user = input.invitationCode
        ? await this.users.createWithInvitation(
            newUser,
            createHash('sha256').update(input.invitationCode).digest('hex'),
          )
        : await this.users.create(newUser);

      if (!user) {
        throw new ConflictException('Koda vabila ni veljavna, je preklicana ali že porabljena.');
      }
      this.logger.info('Account registered');
      return { id: user.id, username: user.username };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Uporabniško ime ali e-poštni naslov je že zaseden.');
      }
      throw error;
    }
  }

  async findPublicProfile(id: string): Promise<PublicUser> {
    const user = await this.users.findPublicProfile(id);
    if (!user) {
      throw new NotFoundException('Uporabnik ne obstaja.');
    }
    return user;
  }

  async syncExternalUser(
    id: string,
    input: { username: string; email: string; role?: 'player' | 'admin' },
  ) {
    const baseUsername = input.username.trim().slice(0, 30) || 'igralec';
    const email = input.email.trim().toLowerCase();
    const role = input.role === 'admin' ? 'admin' : 'player';

    const existing = await this.users.findById(id);
    if (existing && existing.email === email && existing.role === role) {
      return toManagedUser(existing);
    }

    try {
      const synced = await this.users.upsertExternal({
        id,
        username: existing?.username ?? baseUsername,
        email,
        role,
      });
      this.logger.info('External account synchronized');
      return toManagedUser(synced);
    } catch (error) {
      if (isUniqueViolation(error)) {
        try {
          const suffix = id.slice(0, 6);
          const fallbackUsername = `${baseUsername.slice(0, 23)}_${suffix}`;
          const synced = await this.users.upsertExternal({
            id,
            username: fallbackUsername,
            email,
            role,
          });
          this.logger.info('External account synchronized with fallback username');
          return toManagedUser(synced);
        } catch (retryError) {
          if (isUniqueViolation(retryError)) {
            throw new ConflictException('E-poštni naslov je že zaseden.');
          }
          throw retryError;
        }
      }
      throw error;
    }
  }

  list(limit: number, offset: number) {
    return this.users.list(limit, offset).then(({ items, total }) => ({
      items: items.map(toManagedUser),
      total,
    }));
  }

  async updateProfile(id: string, input: UpdateProfileInput) {
    try {
      const user = await this.users.updateProfile(
        id,
        input.username.trim(),
        input.email.trim().toLowerCase(),
      );
      if (!user) {
        throw new NotFoundException('Uporabnik ne obstaja.');
      }
      this.logger.info('Profile updated');
      return toManagedUser(user);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Uporabniško ime ali e-poštni naslov je že zaseden.');
      }
      throw error;
    }
  }

  async setStatus(id: string, isBanned: boolean) {
    const user = await this.users.setStatus(id, isBanned);
    if (!user) {
      throw new NotFoundException('Uporabnik ne obstaja.');
    }
    this.logger.info(isBanned ? 'Account blocked' : 'Account unblocked');
    return toManagedUser(user);
  }

  async delete(id: string): Promise<void> {
    if (!(await this.users.delete(id))) {
      throw new NotFoundException('Uporabnik ne obstaja.');
    }
    this.logger.info('Account deleted');
  }
}
