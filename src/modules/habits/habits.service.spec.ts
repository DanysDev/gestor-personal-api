import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { HabitsService } from './habits.service';
import { PrismaService } from '../../prisma/prisma.service';

function daysAgo(n: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}

const mockPrisma = {
  habit: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  habitLog: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  },
};

describe('HabitsService', () => {
  let service: HabitsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HabitsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<HabitsService>(HabitsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── getStreak() ──────────────────────────────────────────────────────────

  describe('getStreak()', () => {
    const userId = 'user-1';
    const habitId = 'habit-1';

    beforeEach(() => {
      mockPrisma.habit.findFirst.mockResolvedValue({ id: habitId });
    });

    it('devuelve 0 cuando no hay logs', async () => {
      mockPrisma.habitLog.findMany.mockResolvedValue([]);
      expect(await service.getStreak(userId, habitId)).toBe(0);
    });

    it('devuelve 1 para un único log de hoy', async () => {
      mockPrisma.habitLog.findMany.mockResolvedValue([{ date: daysAgo(0) }]);
      expect(await service.getStreak(userId, habitId)).toBe(1);
    });

    it('devuelve el conteo correcto para racha sin interrupciones', async () => {
      mockPrisma.habitLog.findMany.mockResolvedValue([
        { date: daysAgo(0) },
        { date: daysAgo(1) },
        { date: daysAgo(2) },
        { date: daysAgo(3) },
      ]);
      expect(await service.getStreak(userId, habitId)).toBe(4);
    });

    it('rompe la racha en el primer hueco', async () => {
      mockPrisma.habitLog.findMany.mockResolvedValue([
        { date: daysAgo(0) },
        // falta daysAgo(1) — hueco
        { date: daysAgo(2) },
        { date: daysAgo(3) },
      ]);
      expect(await service.getStreak(userId, habitId)).toBe(1);
    });

    it('devuelve 0 si el log más reciente no es hoy', async () => {
      mockPrisma.habitLog.findMany.mockResolvedValue([
        // sin log de hoy — racha empieza desde ayer pero hoy falta
        { date: daysAgo(1) },
        { date: daysAgo(2) },
        { date: daysAgo(3) },
      ]);
      expect(await service.getStreak(userId, habitId)).toBe(0);
    });

    it('lanza NotFoundException para hábito desconocido', async () => {
      mockPrisma.habit.findFirst.mockResolvedValue(null);
      await expect(service.getStreak(userId, 'inexistente')).rejects.toThrow(NotFoundException);
    });
  });

  // ─── checkIn() ────────────────────────────────────────────────────────────

  describe('checkIn()', () => {
    const userId = 'user-1';
    const habitId = 'habit-1';

    it('lanza NotFoundException para hábito desconocido', async () => {
      mockPrisma.habit.findFirst.mockResolvedValue(null);
      await expect(service.checkIn(userId, 'inexistente')).rejects.toThrow(NotFoundException);
    });

    it('crea log y devuelve { checked: true } cuando no hay log previo', async () => {
      mockPrisma.habit.findFirst.mockResolvedValue({ id: habitId });
      mockPrisma.habitLog.findUnique.mockResolvedValue(null);
      mockPrisma.habitLog.create.mockResolvedValue({});

      const result = await service.checkIn(userId, habitId);

      expect(result).toEqual({ checked: true });
      expect(mockPrisma.habitLog.create).toHaveBeenCalledTimes(1);
    });

    it('elimina log y devuelve { checked: false } cuando el log ya existe', async () => {
      mockPrisma.habit.findFirst.mockResolvedValue({ id: habitId });
      mockPrisma.habitLog.findUnique.mockResolvedValue({ id: 'log-1' });
      mockPrisma.habitLog.delete.mockResolvedValue({});

      const result = await service.checkIn(userId, habitId);

      expect(result).toEqual({ checked: false });
      expect(mockPrisma.habitLog.delete).toHaveBeenCalledTimes(1);
      expect(mockPrisma.habitLog.create).not.toHaveBeenCalled();
    });

    it('usa una fecha normalizada (00:00:00) para el log', async () => {
      mockPrisma.habit.findFirst.mockResolvedValue({ id: habitId });
      mockPrisma.habitLog.findUnique.mockResolvedValue(null);
      mockPrisma.habitLog.create.mockResolvedValue({});

      await service.checkIn(userId, habitId);

      const createCall = mockPrisma.habitLog.create.mock.calls[0][0];
      const logDate: Date = createCall.data.date;
      expect(logDate.getHours()).toBe(0);
      expect(logDate.getMinutes()).toBe(0);
      expect(logDate.getSeconds()).toBe(0);
    });
  });

  // ─── remove() ─────────────────────────────────────────────────────────────

  describe('remove()', () => {
    it('lanza NotFoundException cuando el hábito no existe', async () => {
      mockPrisma.habit.findFirst.mockResolvedValue(null);
      await expect(service.remove('user-1', 'inexistente')).rejects.toThrow(NotFoundException);
    });

    it('desactiva el hábito y fija archivedAt (soft-delete)', async () => {
      mockPrisma.habit.findFirst.mockResolvedValue({ id: 'habit-1' });
      mockPrisma.habit.update.mockResolvedValue({});

      await service.remove('user-1', 'habit-1');

      expect(mockPrisma.habit.update).toHaveBeenCalledWith({
        where: { id: 'habit-1' },
        data: expect.objectContaining({ archivedAt: expect.any(Date), active: false }),
      });
    });
  });
});
