import { Module } from '@nestjs/common';
import { AdminController } from './admin/admin.controller';
import { AdminService } from './admin/admin.service';
import { ServiceClient } from './clients/service-client';
import { HealthController } from './health.controller';
import { PrismaService } from './prisma/prisma.service';

@Module({
  controllers: [HealthController, AdminController],
  providers: [PrismaService, ServiceClient, AdminService],
})
export class AppModule {}
