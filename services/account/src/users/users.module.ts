import { Module } from '@nestjs/common';
import { AccountLogger } from '../logging/account-logger';
import { AuthController } from './auth.controller';
import { InvitationsController } from './invitations.controller';
import { InvitationsRepository } from './invitations.repository';
import { InvitationsService } from './invitations.service';
import { PasswordHasher } from './password-hasher';
import { UsersController } from './users.controller';
import { UsersRepository } from './users.repository';
import { UsersService } from './users.service';

@Module({
  controllers: [AuthController, InvitationsController, UsersController],
  providers: [
    AccountLogger,
    InvitationsRepository,
    InvitationsService,
    PasswordHasher,
    UsersRepository,
    UsersService,
  ],
})
export class UsersModule {}
