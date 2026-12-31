import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { ServiceClient } from '../clients/service-client';
import { AdminLogger } from '../logging/admin-logger';
import { PrismaService } from '../prisma/prisma.service';
import {
  AuditLogEntryDto,
  AuditLogQueryDto,
  CreateFoodDto,
  DashboardResponseDto,
  ImportFoodsDto,
  SetDailyChallengeDto,
  UpdateUserStatusDto,
  UsdaSearchQueryDto,
} from './admin.dto';

@Injectable()
export class AdminService {
  private readonly accountUrl =
    process.env.ACCOUNT_URL ?? process.env.ACCOUNT_SERVICE_URL ?? 'http://account:3000';
  private readonly foodCatalogUrl =
    process.env.FOOD_CATALOG_URL ??
    process.env.FOOD_CATALOG_SERVICE_URL ??
    'http://food-catalog:3000';
  private readonly gameEngineUrl =
    process.env.GAME_ENGINE_URL ??
    process.env.GAME_ENGINE_SERVICE_URL ??
    'http://game-engine:3000';
  private readonly leaderboardUrl =
    process.env.LEADERBOARD_URL ??
    process.env.LEADERBOARD_SERVICE_URL ??
    'http://leaderboard:3000';

  constructor(
    private readonly prisma: PrismaService,
    private readonly client: ServiceClient,
    private readonly logger: AdminLogger,
  ) {}

  async getDashboard(): Promise<DashboardResponseDto> {
    const warnings: string[] = [];

    const [usersRes, foodsRes, statsRes, auditLogCount] = await Promise.all([
      this.tryFetchCount(`${this.accountUrl}/users`, 'account', warnings),
      this.tryFetchCount(`${this.foodCatalogUrl}/foods`, 'food-catalog', warnings),
      this.tryFetchCount(`${this.leaderboardUrl}/stats/global`, 'leaderboard', warnings),
      this.prisma.auditLog.count(),
    ]);

    return {
      usersCount: usersRes,
      foodsCount: foodsRes,
      gamesCount: statsRes,
      auditLogCount,
      warnings,
    };
  }

  async getAuditLog(query: AuditLogQueryDto): Promise<AuditLogEntryDto[]> {
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;

    return this.prisma.auditLog.findMany({
      where: query.targetService ? { targetService: query.targetService } : undefined,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  async searchUsda(query: UsdaSearchQueryDto): Promise<unknown> {
    const params = new URLSearchParams({
      q: query.q,
      page: String(query.page ?? 1),
      pageSize: String(query.pageSize ?? 20),
    });

    return this.client.request({
      method: 'GET',
      url: `${this.foodCatalogUrl}/usda/search?${params.toString()}`,
    });
  }

  async getCategories(): Promise<unknown> {
    return this.client.request({
      method: 'GET',
      url: `${this.foodCatalogUrl}/categories`,
    });
  }

  async importFoods(adminId: string, dto: ImportFoodsDto): Promise<unknown> {
    const result = await this.client.request({
      method: 'POST',
      url: `${this.foodCatalogUrl}/foods/import`,
      body: dto,
    });

    await this.recordAudit(adminId, 'FOODS_IMPORT', 'food-catalog', null, dto);
    this.logger.info('Foods imported from USDA');
    return result;
  }

  async createFood(adminId: string, dto: CreateFoodDto): Promise<unknown> {
    const result = await this.client.request<{ id?: string | number }>({
      method: 'POST',
      url: `${this.foodCatalogUrl}/foods`,
      body: dto,
    });

    const targetId = result?.id !== undefined ? String(result.id) : null;
    await this.recordAudit(adminId, 'FOOD_CREATE', 'food-catalog', targetId, dto);
    this.logger.info('Food created');
    return result;
  }

  async updateUserStatus(
    adminId: string,
    userId: string,
    dto: UpdateUserStatusDto,
  ): Promise<unknown> {
    const result = await this.client.request({
      method: 'PUT',
      url: `${this.accountUrl}/users/${encodeURIComponent(userId)}/status`,
      body: { isBanned: dto.isBanned },
    });

    await this.recordAudit(adminId, 'USER_STATUS_UPDATE', 'account', userId, dto);
    this.logger.info(dto.isBanned ? 'User blocked' : 'User unblocked');
    return result;
  }

  async setDailyChallenge(
    adminId: string,
    date: string,
    dto: SetDailyChallengeDto,
  ): Promise<unknown> {
    const result = await this.client.request({
      method: 'PUT',
      url: `${this.gameEngineUrl}/games/daily/${encodeURIComponent(date)}`,
      body: dto,
    });

    await this.recordAudit(adminId, 'DAILY_CHALLENGE_SET', 'game-engine', date, dto);
    this.logger.info('Daily challenge updated');
    return result;
  }

  async deleteResult(adminId: string, resultId: string): Promise<void> {
    await this.client.request({
      method: 'DELETE',
      url: `${this.leaderboardUrl}/results/${encodeURIComponent(resultId)}`,
    });

    await this.recordAudit(adminId, 'RESULT_DELETE', 'leaderboard', resultId, null);
    this.logger.info('Leaderboard result deleted');
  }

  async deleteUser(adminId: string, userId: string): Promise<void> {
    await this.client.request({
      method: 'DELETE',
      url: `${this.accountUrl}/users/${encodeURIComponent(userId)}`,
    });

    await this.recordAudit(adminId, 'USER_DELETE', 'account', userId, null);
    this.logger.info('User account deleted');
  }

  private async tryFetchCount(
    url: string,
    serviceName: string,
    warnings: string[],
  ): Promise<number | null> {
    try {
      const data = await this.client.request<unknown>({ method: 'GET', url });
      if (Array.isArray(data)) {
        return data.length;
      }
      if (typeof data === 'object' && data !== null) {
        const record = data as Record<string, unknown>;
        for (const key of ['total', 'count', 'totalGames', 'gamesCount', 'totalUsers']) {
          if (typeof record[key] === 'number') {
            return record[key] as number;
          }
        }
        if (Array.isArray(record.items)) {
          return record.items.length;
        }
      }
      return null;
    } catch {
      warnings.push(`${serviceName} unreachable`);
      this.logger.warn(`Dashboard count unavailable for ${serviceName}`);
      return null;
    }
  }

  private async recordAudit(
    adminId: string,
    action: string,
    targetService: string,
    targetId: string | null,
    payload: unknown,
  ): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        adminId,
        action,
        targetService,
        targetId,
        payload:
          payload === null || payload === undefined
            ? Prisma.JsonNull
            : (payload as Prisma.InputJsonValue),
      },
    });
  }
}
