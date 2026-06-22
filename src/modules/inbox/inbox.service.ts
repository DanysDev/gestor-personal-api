import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateInboxItemDto } from './dto/create-inbox-item.dto';
import { UpdateInboxItemDto } from './dto/update-inbox-item.dto';
import { QueryInboxDto } from './dto/query-inbox.dto';
import { ConvertToTaskDto } from './dto/convert-to-task.dto';

@Injectable()
export class InboxService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string, query: QueryInboxDto) {
    const where: Record<string, unknown> = { userId, archivedAt: null };
    if (query.status) where.status = query.status;
    if (query.suggestedType) where.suggestedType = query.suggestedType;

    return this.prisma.inboxItem.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(userId: string, dto: CreateInboxItemDto) {
    return this.prisma.inboxItem.create({
      data: {
        userId,
        content: dto.content,
        suggestedType: dto.suggestedType ?? null,
      },
    });
  }

  async update(userId: string, itemId: string, dto: UpdateInboxItemDto) {
    const item = await this.prisma.inboxItem.findFirst({
      where: { id: itemId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Item no encontrado');

    return this.prisma.inboxItem.update({
      where: { id: itemId },
      data: {
        content: dto.content,
        suggestedType: dto.suggestedType,
        status: dto.status,
        convertedEntityType: dto.convertedEntityType,
        convertedEntityId: dto.convertedEntityId,
      },
    });
  }

  async archive(userId: string, itemId: string) {
    const item = await this.prisma.inboxItem.findFirst({
      where: { id: itemId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Item no encontrado');

    return this.prisma.inboxItem.update({
      where: { id: itemId },
      data: { status: 'ARCHIVADO', archivedAt: new Date() },
    });
  }

  async remove(userId: string, itemId: string) {
    const item = await this.prisma.inboxItem.findFirst({
      where: { id: itemId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Item no encontrado');

    return this.prisma.inboxItem.update({
      where: { id: itemId },
      data: { archivedAt: new Date() },
    });
  }

  async convertToTask(userId: string, itemId: string, dto: ConvertToTaskDto) {
    const item = await this.prisma.inboxItem.findFirst({
      where: { id: itemId, userId, archivedAt: null },
      select: { id: true, content: true },
    });
    if (!item) throw new NotFoundException('Item no encontrado');

    const tagNames = dto.tags
      ? dto.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const task = await this.prisma.task.create({
      data: {
        userId,
        title: dto.title ?? item.content,
        description: dto.description ?? null,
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

    await this.prisma.inboxItem.update({
      where: { id: itemId },
      data: {
        status: 'CONVERTIDO',
        convertedEntityType: 'TASK',
        convertedEntityId: task.id,
      },
    });

    return task;
  }
}
