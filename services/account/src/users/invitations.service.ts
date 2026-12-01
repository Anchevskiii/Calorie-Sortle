import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { InvitationsRepository } from './invitations.repository';

@Injectable()
export class InvitationsService {
  constructor(private readonly invitations: InvitationsRepository) {}

  async create(): Promise<{ id: string; code: string; createdAt: Date }> {
    const code = randomBytes(24).toString('base64url');
    const codeHash = createHash('sha256').update(code).digest('hex');
    const invitation = await this.invitations.create(randomUUID(), codeHash);
    return { ...invitation, code };
  }

  async revoke(id: string): Promise<void> {
    const result = await this.invitations.revoke(id);
    if (result.status === 'not-found') {
      throw new NotFoundException('Vabilo ne obstaja.');
    }
    if (result.status === 'unavailable') {
      throw new ConflictException('Vabilo je že porabljeno ali preklicano.');
    }
  }
}
