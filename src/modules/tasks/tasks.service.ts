import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { QueryTasksDto } from './dto/query-tasks.dto';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string, query: QueryTasksDto) {
    const where: Record<string, unknown> = { userId, archivedAt: null };
    if (query.status) where.status = query.status;
    if (query.areaId) where.areaId = query.areaId;
    if (query.tag) {
      where.taskTags = { some: { tag: { name: query.tag, userId } } };
    }

    return this.prisma.task.findMany({
      where,
      orderBy: [
        { dueDate: { sort: 'asc', nulls: 'last' } },
        { createdAt: 'desc' },
      ],
      include: {
        area: { select: { id: true, name: true, color: true } },
        taskTags: { include: { tag: { select: { id: true, name: true } } } },
      },
    });
  }

  async create(userId: string, dto: CreateTaskDto) {
    const tagNames = dto.tags
      ? dto.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    return this.prisma.task.create({
      data: {
        userId,
        title: dto.title,
        description: dto.description ?? null,
        status: dto.status ?? undefined,
        priority: dto.priority ?? undefined,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        areaId: dto.areaId ?? null,
        taskTags: tagNames.length
          ? {
              create: tagNames.map((name) => ({
                tag: {
                  connectOrCreate: {
                    where: { userId_name: { userId, name } },
                    create: { userId, name },
                  },
                },
              })),
            }
          : undefined,
      },
      include: {
        area: { select: { id: true, name: true, color: true } },
        taskTags: { include: { tag: { select: { id: true, name: true } } } },
      },
    });
  }

  async update(userId: string, taskId: string, dto: UpdateTaskDto) {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!task) throw new NotFoundException('Tarea no encontrada');

    const tagNames = dto.tags
      ? dto.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : undefined;

    return this.prisma.task.update({
      where: { id: taskId },
      data: {
        title: dto.title,
        description: dto.description ?? null,
        status: dto.status,
        priority: dto.priority,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        areaId: dto.areaId ?? null,
        ...(tagNames !== undefined && {
          taskTags: {
            deleteMany: {},
            create: tagNames.map((name) => ({
              tag: {
                connectOrCreate: {
                  where: { userId_name: { userId, name } },
                  create: { userId, name },
                },
              },
            })),
          },
        }),
      },
      include: {
        area: { select: { id: true, name: true, color: true } },
        taskTags: { include: { tag: { select: { id: true, name: true } } } },
      },
    });
  }

  async remove(userId: string, taskId: string) {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!task) throw new NotFoundException('Tarea no encontrada');

    return this.prisma.task.update({
      where: { id: taskId },
      data: { archivedAt: new Date() },
    });
  }

  async complete(userId: string, taskId: string) {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!task) throw new NotFoundException('Tarea no encontrada');

    return this.prisma.task.update({
      where: { id: taskId },
      data: { status: 'COMPLETADA', completedAt: new Date() },
    });
  }
}
