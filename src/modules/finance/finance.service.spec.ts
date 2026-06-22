import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FinanceService } from './finance.service';
import { PrismaService } from '../../prisma/prisma.service';

const baseAccount = {
  userId: 'u1',
  createdAt: new Date(),
  updatedAt: new Date(),
  archivedAt: null,
};

const mockPrisma = {
  financeAccount: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  financeCategory: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  transaction: {
    findMany: jest.fn(),
    groupBy: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    delete: jest.fn(),
  },
  $transaction: jest.fn(),
};

describe('FinanceService', () => {
  let service: FinanceService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<FinanceService>(FinanceService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── listAccounts() — effectiveBalance ────────────────────────────────────

  describe('listAccounts() — cálculo de effectiveBalance', () => {
    it('efectiveBalance = balance inicial + ingresos - gastos', async () => {
      mockPrisma.financeAccount.findMany.mockResolvedValue([
        { id: 'acc-1', name: 'Principal', balance: 1000, ...baseAccount },
      ]);
      mockPrisma.transaction.groupBy.mockResolvedValue([
        { accountId: 'acc-1', type: 'INGRESO', _sum: { amount: 500 } },
        { accountId: 'acc-1', type: 'GASTO', _sum: { amount: 200 } },
      ]);

      const accounts = await service.listAccounts('u1');

      expect(accounts[0].effectiveBalance).toBe(1300); // 1000 + 500 - 200
    });

    it('effectiveBalance = balance cuando no hay transacciones', async () => {
      mockPrisma.financeAccount.findMany.mockResolvedValue([
        { id: 'acc-1', name: 'Efectivo', balance: 120, ...baseAccount },
      ]);
      mockPrisma.transaction.groupBy.mockResolvedValue([]);

      const accounts = await service.listAccounts('u1');

      expect(accounts[0].effectiveBalance).toBe(120);
    });

    it('acumula ingresos de múltiples cuentas de forma independiente', async () => {
      mockPrisma.financeAccount.findMany.mockResolvedValue([
        { id: 'acc-1', name: 'Principal', balance: 1000, ...baseAccount },
        { id: 'acc-2', name: 'Ahorro', balance: 500, ...baseAccount },
      ]);
      mockPrisma.transaction.groupBy.mockResolvedValue([
        { accountId: 'acc-1', type: 'GASTO', _sum: { amount: 100 } },
        { accountId: 'acc-2', type: 'INGRESO', _sum: { amount: 200 } },
      ]);

      const accounts = await service.listAccounts('u1');

      expect(accounts.find((a) => a.id === 'acc-1')!.effectiveBalance).toBe(900);
      expect(accounts.find((a) => a.id === 'acc-2')!.effectiveBalance).toBe(700);
    });
  });

  // ─── createAccount() ──────────────────────────────────────────────────────

  describe('createAccount()', () => {
    it('lanza ConflictException en nombre duplicado (P2002)', async () => {
      const p2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '5',
      });
      mockPrisma.financeAccount.create.mockRejectedValue(p2002);

      await expect(service.createAccount('u1', { name: 'Principal' })).rejects.toThrow(ConflictException);
    });

    it('relanza errores no relacionados con duplicados', async () => {
      const genericError = new Error('DB error');
      mockPrisma.financeAccount.create.mockRejectedValue(genericError);

      await expect(service.createAccount('u1', { name: 'X' })).rejects.toThrow('DB error');
    });
  });

  // ─── removeTransaction() — aislamiento por usuario ───────────────────────

  describe('removeTransaction()', () => {
    it('lanza NotFoundException cuando la transacción no existe', async () => {
      mockPrisma.transaction.findFirst.mockResolvedValue(null);
      await expect(service.removeTransaction('u1', 'tx-999')).rejects.toThrow(NotFoundException);
    });

    it('filtra por userId para garantizar aislamiento entre usuarios', async () => {
      mockPrisma.transaction.findFirst.mockResolvedValue(null);
      await service.removeTransaction('u1', 'tx-1').catch(() => {});
      expect(mockPrisma.transaction.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ userId: 'u1' }) }),
      );
    });
  });

  // ─── updateTransaction() — aislamiento por usuario ───────────────────────

  describe('updateTransaction()', () => {
    it('lanza NotFoundException cuando la transacción no existe', async () => {
      mockPrisma.transaction.findFirst.mockResolvedValue(null);
      await expect(
        service.updateTransaction('u1', 'tx-999', { type: 'GASTO', amount: 10, description: 'x', date: '2026-01-01' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── getSummary() — cálculo de totales ───────────────────────────────────

  describe('getSummary() — totales del mes', () => {
    beforeEach(() => {
      // listAccounts() internamente llama a financeAccount.findMany + transaction.groupBy
      mockPrisma.financeAccount.findMany.mockResolvedValue([]);
      mockPrisma.transaction.groupBy.mockResolvedValue([]);
      mockPrisma.financeCategory.findMany.mockResolvedValue([]);
    });

    it('calcula totalIncome, totalExpenses y balance correctamente', async () => {
      mockPrisma.transaction.findMany
        .mockResolvedValueOnce([
          // transacciones del mes
          { id: 't1', type: 'INGRESO', amount: 2200, categoryId: null, category: null },
          { id: 't2', type: 'INGRESO', amount: 350, categoryId: null, category: null },
          { id: 't3', type: 'GASTO', amount: 89.5, categoryId: null, category: null },
          { id: 't4', type: 'GASTO', amount: 45.2, categoryId: null, category: null },
        ])
        .mockResolvedValueOnce([]); // recentTransactions

      const summary = await service.getSummary('u1');

      expect(summary.totalIncome).toBeCloseTo(2550);
      expect(summary.totalExpenses).toBeCloseTo(134.7);
      expect(summary.balance).toBeCloseTo(2415.3);
    });

    it('devuelve totales a cero cuando no hay transacciones', async () => {
      mockPrisma.transaction.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const summary = await service.getSummary('u1');

      expect(summary.totalIncome).toBe(0);
      expect(summary.totalExpenses).toBe(0);
      expect(summary.balance).toBe(0);
    });

    it('el balance es ingreso - gasto (puede ser negativo)', async () => {
      mockPrisma.transaction.findMany
        .mockResolvedValueOnce([
          { id: 't1', type: 'GASTO', amount: 1000, categoryId: null, category: null },
          { id: 't2', type: 'INGRESO', amount: 300, categoryId: null, category: null },
        ])
        .mockResolvedValueOnce([]);

      const summary = await service.getSummary('u1');

      expect(summary.balance).toBeCloseTo(-700);
    });

    it('calcula el porcentaje de gasto sobre presupuesto por categoría', async () => {
      const catId = 'cat-1';
      mockPrisma.transaction.findMany
        .mockResolvedValueOnce([
          {
            id: 't1',
            type: 'GASTO',
            amount: 75,
            categoryId: catId,
            category: { id: catId, name: 'Alimentación', color: '#16A34A', budget: 150 },
          },
        ])
        .mockResolvedValueOnce([]);

      const summary = await service.getSummary('u1');
      const cat = summary.byCategory.find((c) => c.categoryId === catId);

      expect(cat).toBeDefined();
      expect(cat!.percentage).toBe(50); // 75/150 = 50%
    });
  });

  // ─── removeAccount() ──────────────────────────────────────────────────────

  describe('removeAccount()', () => {
    it('lanza NotFoundException cuando la cuenta no existe', async () => {
      mockPrisma.financeAccount.findFirst.mockResolvedValue(null);
      await expect(service.removeAccount('u1', 'acc-999')).rejects.toThrow(NotFoundException);
    });
  });
});
