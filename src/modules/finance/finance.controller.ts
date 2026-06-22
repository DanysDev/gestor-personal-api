import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { FinanceService } from './finance.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { QueryTransactionsDto } from './dto/query-transactions.dto';
import { TransferAccountDto } from './dto/transfer-account.dto';
import { TransferCategoryDto } from './dto/transfer-category.dto';

@UseGuards(JwtAuthGuard)
@Controller('finance')
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  // ─── Summary ─────────────────────────────────────────────────────────────

  @Get('summary')
  summary(@CurrentUser('sub') userId: string, @Query('month') month?: string) {
    return this.financeService.getSummary(userId, month);
  }

  // ─── Accounts ─────────────────────────────────────────────────────────────

  @Get('accounts')
  listAccounts(@CurrentUser('sub') userId: string) {
    return this.financeService.listAccounts(userId);
  }

  @Post('accounts')
  createAccount(@CurrentUser('sub') userId: string, @Body() dto: CreateAccountDto) {
    return this.financeService.createAccount(userId, dto);
  }

  @Patch('accounts/:id')
  updateAccount(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) accountId: string,
    @Body() dto: UpdateAccountDto,
  ) {
    return this.financeService.updateAccount(userId, accountId, dto);
  }

  @Delete('accounts/:id')
  removeAccount(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) accountId: string,
  ) {
    return this.financeService.removeAccount(userId, accountId);
  }

  @Post('accounts/:id/transfer')
  transferAccount(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) accountId: string,
    @Body() dto: TransferAccountDto,
  ) {
    return this.financeService.transferAndDeleteAccount(userId, accountId, dto.targetAccountId);
  }

  // ─── Categories ───────────────────────────────────────────────────────────

  @Get('categories')
  listCategories(@CurrentUser('sub') userId: string) {
    return this.financeService.listCategories(userId);
  }

  @Post('categories')
  createCategory(@CurrentUser('sub') userId: string, @Body() dto: CreateCategoryDto) {
    return this.financeService.createCategory(userId, dto);
  }

  @Patch('categories/:id')
  updateCategory(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) categoryId: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.financeService.updateCategory(userId, categoryId, dto);
  }

  @Delete('categories/:id')
  removeCategory(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) categoryId: string,
  ) {
    return this.financeService.removeCategory(userId, categoryId);
  }

  @Post('categories/:id/transfer')
  transferCategory(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) categoryId: string,
    @Body() dto: TransferCategoryDto,
  ) {
    return this.financeService.transferAndDeleteCategory(userId, categoryId, dto.targetCategoryId);
  }

  // ─── Transactions ─────────────────────────────────────────────────────────

  @Get('transactions')
  listTransactions(@CurrentUser('sub') userId: string, @Query() query: QueryTransactionsDto) {
    return this.financeService.listTransactions(userId, query);
  }

  @Post('transactions')
  createTransaction(@CurrentUser('sub') userId: string, @Body() dto: CreateTransactionDto) {
    return this.financeService.createTransaction(userId, dto);
  }

  @Patch('transactions/:id')
  updateTransaction(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) txId: string,
    @Body() dto: UpdateTransactionDto,
  ) {
    return this.financeService.updateTransaction(userId, txId, dto);
  }

  @Delete('transactions/:id')
  removeTransaction(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) txId: string,
  ) {
    return this.financeService.removeTransaction(userId, txId);
  }
}
