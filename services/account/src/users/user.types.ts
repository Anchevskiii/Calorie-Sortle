export type UserRole = 'player' | 'admin';

export interface UserRecord {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  created_at: Date;
  is_banned: boolean;
}

export interface PublicUser {
  id: string;
  username: string;
}

export interface CreateUserRecord {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
}

export interface CreatedInvitation {
  id: string;
  createdAt: Date;
}

export type RevokedInvitation =
  | { status: 'revoked' }
  | { status: 'not-found' }
  | { status: 'unavailable' };
