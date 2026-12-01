import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { ResultsModule } from './results/results.module';

@Module({ imports: [ResultsModule], controllers: [HealthController] })
export class AppModule {}
