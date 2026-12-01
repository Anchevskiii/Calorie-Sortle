import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type { CreatedInvitation, RevokedInvitation } from './user.types';

@Injectable()
export class InvitationsRepository {
  constructor(private readonly database: DatabaseService) {}

  async create(id: string, codeHash: string): Promise<CreatedInvitation> {
    const { rows } = await this.database.query<CreatedInvitation>(
      `INSERT INTO invitations (id, code_hash)
       VALUES ($1, $2)
       RETURNING id, created_at AS "createdAt"`,
      [id, codeHash],
    );
    return rows[0]!;
  }

  async revoke(id: string): Promise<RevokedInvitation> {
    const updated = await this.database.query(
      `UPDATE invitations SET revoked_at = now()
       WHERE id = $1 AND consumed_at IS NULL AND revoked_at IS NULL
       RETURNING id`,
      [id],
    );
    if (updated.rowCount === 1) {
      return { status: 'revoked' };
    }

    const existing = await this.database.query<{ consumed_at: Date | null; revoked_at: Date | null }>(
      'SELECT consumed_at, revoked_at FROM invitations WHERE id = $1',
      [id],
    );
    if (existing.rowCount === 0) {
      return { status: 'not-found' };
    }
    return { status: 'unavailable' };
  }
}
