import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { QueryTransactionsDto } from './dto/query-transactions.dto';

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Accounts ────────────────────────────────────────────────────────────

  async listAccounts(userId: string) {
    const accounts = await this.prisma.financeAccount.findMany({
      where: { userId, archivedAt: null },
      orderBy: { createdAt: 'asc' },
    });

    const txTotals = await this.prisma.transaction.groupBy({
      by: ['accountId', 'type'],
      where: { userId, accountId: { in: accounts.map((a) => a.id) } },
      _sum: { amount: true },
    });

    return accounts.map((acc) => {
      const income =
        txTotals.find((t) => t.accountId === acc.id && t.type === 'INGRESO')
          ?._sum.amount ?? 0;
      const expense =
        txTotals.find((t) => t.accountId === acc.id && t.type === 'GASTO')?._sum
          .amount ?? 0;
      return {
        id: acc.id,
        userId: acc.userId,
        name: acc.name,
        balance: Number(acc.balance),
        effectiveBalance:
          Number(acc.balance) + Number(income) - Number(expense),
        createdAt: acc.createdAt,
        updatedAt: acc.updatedAt,
        archivedAt: acc.archivedAt,
      };
    });
  }

  async createAccount(userId: string, dto: CreateAccountDto) {
    try {
      const acc = await this.prisma.financeAccount.create({
        data: { userId, name: dto.name, balance: dto.balance ?? 0 },
      });
      return {
        ...acc,
        balance: Number(acc.balance),
        effectiveBalance: Number(acc.balance),
      };
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException(
          `Ya existe una cuenta con el nombre "${dto.name}"`,
        );
      }
      throw e;
    }
  }

  async updateAccount(
    userId: string,
    accountId: string,
    dto: UpdateAccountDto,
  ) {
    const account = await this.prisma.financeAccount.findFirst({
      where: { id: accountId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!account) throw new NotFoundException('Cuenta no encontrada');

    return this.prisma.financeAccount.update({
      where: { id: accountId },
      data: { name: dto.name, balance: dto.balance },
    });
  }

  async removeAccount(userId: string, accountId: string) {
    const account = await this.prisma.financeAccount.findFirst({
      where: { id: accountId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!account) throw new NotFoundException('Cuenta no encontrada');

    return this.prisma.financeAccount.update({
      where: { id: accountId },
      data: { archivedAt: new Date() },
    });
  }

  async transferAndDeleteAccount(
    userId: string,
    sourceId: string,
    targetId: string,
  ) {
    const [source, target] = await Promise.all([
      this.prisma.financeAccount.findFirst({
        where: { id: sourceId, userId, archivedAt: null },
      }),
      this.prisma.financeAccount.findFirst({
        where: { id: targetId, userId, archivedAt: null },
      }),
    ]);
    if (!source) throw new NotFoundException('Cuenta origen no encontrada');
    if (!target) throw new NotFoundException('Cuenta destino no encontrada');

    await this.prisma.$transaction([
      this.prisma.transaction.updateMany({
        where: { accountId: sourceId },
        data: { accountId: targetId },
      }),
      this.prisma.financeAccount.update({
        where: { id: targetId },
        data: { balance: { increment: source.balance } },
      }),
      this.prisma.financeAccount.update({
        where: { id: sourceId },
        data: { archivedAt: new Date() },
      }),
    ]);
  }

  // ─── Categories ──────────────────────────────────────────────────────────

  async listCategories(userId: string) {
    const cats = await this.prisma.financeCategory.findMany({
      where: { userId },
      orderBy: { name: 'asc' },
      include: { _count: { select: { transactions: true } } },
    });
    return cats.map((c) => ({
      id: c.id,
      userId: c.userId,
      name: c.name,
      budget: c.budget ? Number(c.budget) : null,
      color: c.color,
      createdAt: c.createdAt,
      transactionCount: c._count.transactions,
    }));
  }

  async createCategory(userId: string, dto: CreateCategoryDto) {
    try {
      const cat = await this.prisma.financeCategory.create({
        data: {
          userId,
          name: dto.name,
          budget: dto.budget ?? null,
          color: dto.color ?? null,
        },
      });
      return {
        id: cat.id,
        userId: cat.userId,
        name: cat.name,
        budget: cat.budget ? Number(cat.budget) : null,
        color: cat.color,
        createdAt: cat.createdAt,
        transactionCount: 0,
      };
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException(
          `Ya existe una categoria con el nombre "${dto.name}"`,
        );
      }
      throw e;
    }
  }

  async updateCategory(
    userId: string,
    categoryId: string,
    dto: UpdateCategoryDto,
  ) {
    const category = await this.prisma.financeCategory.findFirst({
      where: { id: categoryId, userId },
      select: { id: true },
    });
    if (!category) throw new NotFoundException('Categoria no encontrada');

    return this.prisma.financeCategory.update({
      where: { id: categoryId },
      data: { name: dto.name, budget: dto.budget, color: dto.color },
    });
  }

  async removeCategory(userId: string, categoryId: string) {
    const category = await this.prisma.financeCategory.findFirst({
      where: { id: categoryId, userId },
      select: { id: true },
    });
    if (!category) throw new NotFoundException('Categoria no encontrada');

    return this.prisma.financeCategory.delete({ where: { id: categoryId } });
  }

  async transferAndDeleteCategory(
    userId: string,
    sourceId: string,
    targetId: string,
  ) {
    const [source, target] = await Promise.all([
      this.prisma.financeCategory.findFirst({
        where: { id: sourceId, userId },
      }),
      this.prisma.financeCategory.findFirst({
        where: { id: targetId, userId },
      }),
    ]);
    if (!source) throw new NotFoundException('Categoria origen no encontrada');
    if (!target) throw new NotFoundException('Categoria destino no encontrada');

    await this.prisma.$transaction([
      this.prisma.transaction.updateMany({
        where: { categoryId: sourceId },
        data: { categoryId: targetId },
      }),
      this.prisma.financeCategory.delete({ where: { id: sourceId } }),
    ]);
  }

  // ─── Transactions ─────────────────────────────────────────────────────────

  listTransactions(userId: string, query: QueryTransactionsDto) {
    const where: {
      userId: string;
      date?: { gte: Date; lte: Date };
      type?: 'INGRESO' | 'GASTO';
    } = { userId };

    if (query.month) {
      const { start, end } = this.monthRange(query.month);
      where.date = { gte: start, lte: end };
    }

    if (query.type) {
      where.type = query.type;
    }

    return this.prisma.transaction.findMany({
      where,
      orderBy: { date: 'desc' },
      include: {
        account: { select: { id: true, name: true } },
        category: { select: { id: true, name: true, color: true } },
      },
    });
  }

  createTransaction(userId: string, dto: CreateTransactionDto) {
    return this.prisma.transaction.create({
      data: {
        userId,
        type: dto.type,
        amount: dto.amount,
        description: dto.description,
        date: new Date(dto.date),
        accountId: dto.accountId ?? null,
        categoryId: dto.categoryId ?? null,
        note: dto.note ?? null,
      },
      include: {
        account: { select: { id: true, name: true } },
        category: { select: { id: true, name: true, color: true } },
      },
    });
  }

  async updateTransaction(
    userId: string,
    txId: string,
    dto: UpdateTransactionDto,
  ) {
    const tx = await this.prisma.transaction.findFirst({
      where: { id: txId, userId },
      select: { id: true },
    });
    if (!tx) throw new NotFoundException('Transaccion no encontrada');

    return this.prisma.transaction.update({
      where: { id: txId },
      data: {
        type: dto.type,
        amount: dto.amount,
        description: dto.description,
        date: dto.date ? new Date(dto.date) : undefined,
        accountId: dto.accountId,
        categoryId: dto.categoryId,
        note: dto.note,
      },
      include: {
        account: { select: { id: true, name: true } },
        category: { select: { id: true, name: true, color: true } },
      },
    });
  }

  async removeTransaction(userId: string, txId: string) {
    const tx = await this.prisma.transaction.findFirst({
      where: { id: txId, userId },
      select: { id: true },
    });
    if (!tx) throw new NotFoundException('Transaccion no encontrada');

    return this.prisma.transaction.delete({ where: { id: txId } });
  }

  // ─── Summary ──────────────────────────────────────────────────────────────

  async getSummary(userId: string, month?: string) {
    const { start, end } = this.monthRange(month);

    const [transactions, accounts, categories] = await Promise.all([
      this.prisma.transaction.findMany({
        where: { userId, date: { gte: start, lte: end } },
        include: {
          category: {
            select: { id: true, name: true, color: true, budget: true },
          },
        },
      }),
      this.listAccounts(userId),
      this.prisma.financeCategory.findMany({ where: { userId } }),
    ]);

    const totalIncome = transactions
      .filter((t) => t.type === 'INGRESO')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const totalExpenses = transactions
      .filter((t) => t.type === 'GASTO')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    // Agrupación por categoría: spent = solo GASTO (para presupuesto), totalAmount = todos los movimientos
    const categoryMap = new Map<
      string,
      {
        categoryId: string | null;
        categoryName: string;
        color: string | null;
        budget: number | null;
        spent: number;
        totalAmount: number;
      }
    >();

    for (const tx of transactions) {
      const key = tx.categoryId ?? '__sin_categoria__';
      const amount = Number(tx.amount);
      const existing = categoryMap.get(key);
      if (existing) {
        if (tx.type === 'GASTO') existing.spent += amount;
        existing.totalAmount += amount;
      } else {
        categoryMap.set(key, {
          categoryId: tx.categoryId,
          categoryName: tx.category?.name ?? 'Sin categoría',
          color: tx.category?.color ?? null,
          budget: tx.category?.budget ? Number(tx.category.budget) : null,
          spent: tx.type === 'GASTO' ? amount : 0,
          totalAmount: amount,
        });
      }
    }

    const byCategory = [...categoryMap.values()].map((c) => ({
      ...c,
      percentage: c.budget ? Math.round((c.spent / c.budget) * 100) : null,
    }));

    const recentTransactions = await this.prisma.transaction.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: 10,
      include: {
        account: { select: { id: true, name: true } },
        category: { select: { id: true, name: true, color: true } },
      },
    });

    return {
      month: month ?? this.currentMonth(),
      totalIncome,
      totalExpenses,
      balance: totalIncome - totalExpenses,
      byCategory,
      accounts,
      recentTransactions,
    };
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private monthRange(month?: string): { start: Date; end: Date } {
    const ref = month ?? this.currentMonth();
    const [year, m] = ref.split('-').map(Number);
    const start = new Date(year, m - 1, 1);
    const end = new Date(year, m, 0, 23, 59, 59, 999);
    return { start, end };
  }

  private currentMonth(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
}
