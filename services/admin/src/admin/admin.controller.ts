import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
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
import { AdminService } from './admin.service';

@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get aggregated dashboard counts from downstream services' })
  @ApiOkResponse({ type: DashboardResponseDto })
  getDashboard(): Promise<DashboardResponseDto> {
    return this.adminService.getDashboard();
  }

  @Get('audit-log')
  @ApiOperation({ summary: 'List recorded admin actions' })
  @ApiOkResponse({ type: [AuditLogEntryDto] })
  getAuditLog(@Query() query: AuditLogQueryDto): Promise<AuditLogEntryDto[]> {
    return this.adminService.getAuditLog(query);
  }

  @Get('usda/search')
  @ApiOperation({ summary: 'Search foods in USDA FoodData Central via Food Catalog' })
  @ApiOkResponse({ description: 'USDA search results' })
  searchUsda(@Query() query: UsdaSearchQueryDto): Promise<unknown> {
    return this.adminService.searchUsda(query);
  }

  @Get('categories')
  @ApiOperation({ summary: 'List food categories from Food Catalog' })
  @ApiOkResponse({ description: 'Food categories' })
  getCategories(): Promise<unknown> {
    return this.adminService.getCategories();
  }

  @Post('foods/import')
  @ApiOperation({ summary: 'Trigger USDA food import in Food Catalog Service' })
  @ApiCreatedResponse({ description: 'Food import triggered' })
  importFoods(
    @Headers('x-user-id') adminId: string | undefined,
    @Body() dto: ImportFoodsDto,
  ): Promise<unknown> {
    return this.adminService.importFoods(adminId ?? 'system', dto);
  }

  @Post('foods')
  @ApiOperation({ summary: 'Create a food item manually in Food Catalog Service' })
  @ApiCreatedResponse({ description: 'Food item created' })
  createFood(
    @Headers('x-user-id') adminId: string | undefined,
    @Body() dto: CreateFoodDto,
  ): Promise<unknown> {
    return this.adminService.createFood(adminId ?? 'system', dto);
  }

  @Put('users/:id/status')
  @ApiOperation({ summary: 'Ban or unban a user account in Account Service' })
  @ApiOkResponse({ description: 'User status updated' })
  updateUserStatus(
    @Headers('x-user-id') adminId: string | undefined,
    @Param('id') userId: string,
    @Body() dto: UpdateUserStatusDto,
  ): Promise<unknown> {
    return this.adminService.updateUserStatus(adminId ?? 'system', userId, dto);
  }

  @Put('daily-challenge/:date')
  @ApiOperation({ summary: 'Set daily challenge rounds for a given date in Game Engine' })
  @ApiOkResponse({ description: 'Daily challenge updated' })
  setDailyChallenge(
    @Headers('x-user-id') adminId: string | undefined,
    @Param('date') date: string,
    @Body() dto: SetDailyChallengeDto,
  ): Promise<unknown> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new BadRequestException('Invalid date format, expected YYYY-MM-DD');
    }
    return this.adminService.setDailyChallenge(adminId ?? 'system', date, dto);
  }

  @Delete('results/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a disputed result in Leaderboard Service' })
  @ApiNoContentResponse({ description: 'Result deleted' })
  deleteResult(
    @Headers('x-user-id') adminId: string | undefined,
    @Param('id') resultId: string,
  ): Promise<void> {
    return this.adminService.deleteResult(adminId ?? 'system', resultId);
  }

  @Delete('users/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a user account in Account Service' })
  @ApiNoContentResponse({ description: 'User deleted' })
  deleteUser(
    @Headers('x-user-id') adminId: string | undefined,
    @Param('id') userId: string,
  ): Promise<void> {
    return this.adminService.deleteUser(adminId ?? 'system', userId);
  }
}
