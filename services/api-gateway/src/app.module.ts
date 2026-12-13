import { Module } from '@nestjs/common';
import { JwtVerifierService } from './auth/jwt-verifier.service';
import { UserSyncService } from './auth/user-sync.service';
import { HealthController } from './health.controller';
import { GatewayLogger } from './logging/gateway-logger';
import { ProxyController } from './proxy/proxy.controller';
import { ProxyService } from './proxy/proxy.service';

@Module({
  controllers: [HealthController, ProxyController],
  providers: [ProxyService, JwtVerifierService, UserSyncService, GatewayLogger],
})
export class AppModule {}
