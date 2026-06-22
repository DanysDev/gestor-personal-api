import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { PrismaService } from '../../prisma/prisma.service';

const mockPrisma = {
  task: {
    findMany: jest.fn(),
    create: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  },
};

describe('TasksService', () => {
  let service: TasksService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<TasksService>(TasksService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── list() ───────────────────────────────────────────────────────────────

  describe('list()', () => {
    it('siempre filtra por userId', () => {
      mockPrisma.task.findMany.mockResolvedValue([]);
      service.list('user-42', {});
      expect(mockPrisma.task.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: 'user-42' }),
        }),
      );
    });

    it('excluye tareas archivadas (archivedAt: null)', () => {
      mockPrisma.task.findMany.mockResolvedValue([]);
      service.list('user-1', {});
      expect(mockPrisma.task.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ archivedAt: null }),
        }),
      );
    });

    it('aplica filtro de status cuando se proporciona', () => {
      mockPrisma.task.findMany.mockResolvedValue([]);
      service.list('user-1', { status: 'PENDIENTE' as const });
      expect(mockPrisma.task.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'PENDIENTE' }),
        }),
      );
    });

    it('no aplica filtro de status cuando no se proporciona', () => {
      mockPrisma.task.findMany.mockResolvedValue([]);
      service.list('user-1', {});
      const call = mockPrisma.task.findMany.mock.calls[0][0];
      expect(call.where.status).toBeUndefined();
    });
  });

  // ─── complete() ───────────────────────────────────────────────────────────

  describe('complete()', () => {
    it('lanza NotFoundException cuando la tarea no existe', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(null);
      await expect(service.complete('user-1', 'task-999')).rejects.toThrow(NotFoundException);
    });

    it('busca la tarea filtrando por userId (aislamiento)', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(null);
      await service.complete('user-2', 'task-1').catch(() => {});
      expect(mockPrisma.task.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: 'user-2', id: 'task-1' }),
        }),
      );
    });

    it('actualiza status a COMPLETADA y fija completedAt', async () => {
      mockPrisma.task.findFirst.mockResolvedValue({ id: 'task-1' });
      mockPrisma.task.update.mockResolvedValue({ id: 'task-1', status: 'COMPLETADA' });

      await service.complete('user-1', 'task-1');

      expect(mockPrisma.task.update).toHaveBeenCalledWith({
        where: { id: 'task-1' },
        data: expect.objectContaining({
          status: 'COMPLETADA',
          completedAt: expect.any(Date),
        }),
      });
    });
  });

  // ─── remove() ─────────────────────────────────────────────────────────────

  describe('remove()', () => {
    it('lanza NotFoundException cuando la tarea no existe', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(null);
      await expect(service.remove('user-1', 'task-999')).rejects.toThrow(NotFoundException);
    });

    it('hace soft-delete fijando archivedAt (no borrado físico)', async () => {
      mockPrisma.task.findFirst.mockResolvedValue({ id: 'task-1' });
      mockPrisma.task.update.mockResolvedValue({ id: 'task-1' });

      await service.remove('user-1', 'task-1');

      expect(mockPrisma.task.update).toHaveBeenCalledWith({
        where: { id: 'task-1' },
        data: expect.objectContaining({ archivedAt: expect.any(Date) }),
      });
    });
  });

  // ─── update() ─────────────────────────────────────────────────────────────

  describe('update()', () => {
    it('lanza NotFoundException cuando la tarea no existe o es de otro usuario', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(null);
      await expect(service.update('user-1', 'task-999', { title: 'X' })).rejects.toThrow(NotFoundException);
    });

    it('verifica ownership antes de actualizar', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(null);
      await service.update('user-A', 'task-1', { title: 'X' }).catch(() => {});
      expect(mockPrisma.task.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: 'user-A', id: 'task-1' }),
        }),
      );
    });
  });
});
