import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type {
  CreateUserRecord,
  PublicUser,
  UserRecord,
} from './user.types';

@Injectable()
export class UsersRepository {
  constructor(private readonly database: DatabaseService) {}

  async create(user: CreateUserRecord): Promise<UserRecord> {
    const { rows } = await this.database.query<UserRecord>(
      `INSERT INTO users (id, username, email, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id, username, email, role, created_at, is_banned`,
      [user.id, user.username, user.email, user.passwordHash],
    );
    return rows[0]!;
  }

  async createWithInvitation(
    user: CreateUserRecord,
    invitationCodeHash: string,
  ): Promise<UserRecord | null> {
    const { rows } = await this.database.query<UserRecord>(
      `WITH claimed AS (
         UPDATE invitations
         SET consumed_at = now()
         WHERE code_hash = $5 AND consumed_at IS NULL AND revoked_at IS NULL
         RETURNING id
       )
       INSERT INTO users (id, username, email, password_hash)
       SELECT $1, $2, $3, $4 FROM claimed
       RETURNING id, username, email, role, created_at, is_banned`,
      [user.id, user.username, user.email, user.passwordHash, invitationCodeHash],
    );
    return rows[0] ?? null;
  }

  async findPublicProfile(id: string): Promise<PublicUser | null> {
    const { rows } = await this.database.query<PublicUser>(
      'SELECT id, username FROM users WHERE id = $1',
      [id],
    );
    return rows[0] ?? null;
  }

  async list(limit: number, offset: number): Promise<{ items: UserRecord[]; total: number }> {
    const [users, count] = await Promise.all([
      this.database.query<UserRecord>(
        `SELECT id, username, email, role, created_at, is_banned
         FROM users ORDER BY created_at DESC, id LIMIT $1 OFFSET $2`,
        [limit, offset],
      ),
      this.database.query<{ total: string }>('SELECT count(*)::text AS total FROM users'),
    ]);

    return { items: users.rows, total: Number(count.rows[0]!.total) };
  }

  async findById(id: string): Promise<UserRecord | null> {
    const { rows } = await this.database.query<UserRecord>(
      `SELECT id, username, email, role, created_at, is_banned
       FROM users WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async upsertExternal(user: {
    id: string;
    username: string;
    email: string;
    role: 'player' | 'admin';
  }): Promise<UserRecord> {
    const { rows } = await this.database.query<UserRecord>(
      `INSERT INTO users (id, username, email, password_hash, role)
       VALUES ($1, $2, $3, 'supabase-managed', $4)
       ON CONFLICT (id) DO UPDATE
         SET email = EXCLUDED.email,
             role = EXCLUDED.role
       RETURNING id, username, email, role, created_at, is_banned`,
      [user.id, user.username, user.email, user.role],
    );
    return rows[0]!;
  }

  async updateProfile(
    id: string,
    username: string,
    email: string,
  ): Promise<UserRecord | null> {
    const { rows } = await this.database.query<UserRecord>(
      `UPDATE users SET username = $2, email = $3
       WHERE id = $1
       RETURNING id, username, email, role, created_at, is_banned`,
      [id, username, email],
    );
    return rows[0] ?? null;
  }

  async setStatus(id: string, isBanned: boolean): Promise<UserRecord | null> {
    const { rows } = await this.database.query<UserRecord>(
      `UPDATE users SET is_banned = $2
       WHERE id = $1
       RETURNING id, username, email, role, created_at, is_banned`,
      [id, isBanned],
    );
    return rows[0] ?? null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.database.query('DELETE FROM users WHERE id = $1', [id]);
    return result.rowCount === 1;
  }
}
