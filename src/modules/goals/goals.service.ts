import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateGoalDto } from './dto/create-goal.dto';
import { UpdateGoalDto } from './dto/update-goal.dto';
import { CreateMilestoneDto } from './dto/create-milestone.dto';
import { UpdateMilestoneDto } from './dto/update-milestone.dto';

@Injectable()
export class GoalsService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.goal.findMany({
      where: { userId, archivedAt: null },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: {
        area: { select: { id: true, name: true, color: true } },
        milestones: { orderBy: { createdAt: 'asc' } },
        _count: { select: { tasks: true } },
      },
    });
  }

  async create(userId: string, dto: CreateGoalDto) {
    return this.prisma.goal.create({
      data: {
        userId,
        title: dto.title,
        description: dto.description ?? null,
        status: dto.status ?? 'ACTIVA',
        targetDate: dto.targetDate ? new Date(dto.targetDate) : null,
        areaId: dto.areaId ?? null,
        progress: dto.progress ?? 0,
      },
      include: {
        area: { select: { id: true, name: true, color: true } },
        milestones: true,
      },
    });
  }

  async update(userId: string, goalId: string, dto: UpdateGoalDto) {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!goal) throw new NotFoundException('Meta no encontrada');

    return this.prisma.goal.update({
      where: { id: goalId },
      data: {
        title: dto.title,
        description: dto.description ?? null,
        status: dto.status,
        targetDate: dto.targetDate ? new Date(dto.targetDate) : null,
        areaId: dto.areaId ?? null,
        progress: dto.progress,
      },
      include: {
        area: { select: { id: true, name: true, color: true } },
        milestones: { orderBy: { createdAt: 'asc' } },
      },
    });
  }

  async remove(userId: string, goalId: string) {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!goal) throw new NotFoundException('Meta no encontrada');

    return this.prisma.goal.update({
      where: { id: goalId },
      data: { archivedAt: new Date() },
    });
  }

  async createMilestone(userId: string, goalId: string, dto: CreateMilestoneDto) {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!goal) throw new NotFoundException('Meta no encontrada');

    return this.prisma.goalMilestone.create({
      data: {
        goalId,
        title: dto.title,
        targetDate: dto.targetDate ? new Date(dto.targetDate) : null,
        status: dto.status ?? 'PENDIENTE',
      },
    });
  }

  async updateMilestone(
    userId: string,
    goalId: string,
    milestoneId: string,
    dto: UpdateMilestoneDto,
  ) {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!goal) throw new NotFoundException('Meta no encontrada');

    const milestone = await this.prisma.goalMilestone.findFirst({
      where: { id: milestoneId, goalId },
      select: { id: true },
    });
    if (!milestone) throw new NotFoundException('Hito no encontrado');

    const updated = await this.prisma.goalMilestone.update({
      where: { id: milestoneId },
      data: {
        title: dto.title,
        targetDate: dto.targetDate ? new Date(dto.targetDate) : null,
        status: dto.status,
      },
    });

    await this.recalcProgress(goalId);

    return updated;
  }

  async removeMilestone(userId: string, goalId: string, milestoneId: string) {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!goal) throw new NotFoundException('Meta no encontrada');

    await this.prisma.goalMilestone.delete({ where: { id: milestoneId } });

    await this.recalcProgress(goalId);

    return { success: true };
  }

  private async recalcProgress(goalId: string): Promise<void> {
    const milestones = await this.prisma.goalMilestone.findMany({
      where: { goalId },
      select: { status: true },
    });
    if (milestones.length === 0) return;
    const completed = milestones.filter((m) => m.status === 'COMPLETADO').length;
    const progress = Math.round((completed / milestones.length) * 100);
    await this.prisma.goal.update({
      where: { id: goalId },
      data: { progress },
    });
  }
}
