import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateHabitDto } from './dto/create-habit.dto';
import { UpdateHabitDto } from './dto/update-habit.dto';

@Injectable()
export class HabitsService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.habit.findMany({
      where: { userId, archivedAt: null },
      orderBy: [{ active: 'desc' }, { createdAt: 'desc' }],
      include: {
        area: { select: { id: true, name: true, color: true } },
        goal: { select: { id: true, title: true } },
        logs: {
          where: {
            date: { gte: this.weekStart() },
          },
          orderBy: { date: 'desc' },
        },
      },
    });
  }

  async create(userId: string, dto: CreateHabitDto) {
    return this.prisma.habit.create({
      data: {
        userId,
        name: dto.name,
        description: dto.description ?? null,
        frequency: dto.frequency ?? 'DIARIO',
        targetCount: dto.targetCount ?? 1,
        areaId: dto.areaId ?? null,
        goalId: dto.goalId ?? null,
      },
      include: {
        area: { select: { id: true, name: true, color: true } },
        goal: { select: { id: true, title: true } },
      },
    });
  }

  async update(userId: string, habitId: string, dto: UpdateHabitDto) {
    const habit = await this.prisma.habit.findFirst({
      where: { id: habitId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!habit) throw new NotFoundException('Habito no encontrado');

    return this.prisma.habit.update({
      where: { id: habitId },
      data: {
        name: dto.name,
        description: dto.description ?? null,
        frequency: dto.frequency,
        targetCount: dto.targetCount,
        active: dto.active,
        areaId: dto.areaId ?? null,
        goalId: dto.goalId ?? null,
      },
      include: {
        area: { select: { id: true, name: true, color: true } },
        goal: { select: { id: true, title: true } },
      },
    });
  }

  async remove(userId: string, habitId: string) {
    const habit = await this.prisma.habit.findFirst({
      where: { id: habitId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!habit) throw new NotFoundException('Habito no encontrado');

    return this.prisma.habit.update({
      where: { id: habitId },
      data: { archivedAt: new Date(), active: false },
    });
  }

  async checkIn(userId: string, habitId: string, dateStr?: string) {
    const habit = await this.prisma.habit.findFirst({
      where: { id: habitId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!habit) throw new NotFoundException('Habito no encontrado');

    const date = dateStr ? new Date(dateStr) : new Date();
    const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    const existing = await this.prisma.habitLog.findUnique({
      where: { habitId_date: { habitId, date: dateOnly } },
    });

    if (existing) {
      await this.prisma.habitLog.delete({
        where: { habitId_date: { habitId, date: dateOnly } },
      });
      return { checked: false };
    }

    await this.prisma.habitLog.create({
      data: { habitId, date: dateOnly, value: 1 },
    });
    return { checked: true };
  }

  async getStreak(userId: string, habitId: string): Promise<number> {
    const habit = await this.prisma.habit.findFirst({
      where: { id: habitId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!habit) throw new NotFoundException('Habito no encontrado');

    const logs = await this.prisma.habitLog.findMany({
      where: { habitId },
      orderBy: { date: 'desc' },
      select: { date: true },
    });

    if (logs.length === 0) return 0;

    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < logs.length; i++) {
      const expected = new Date(today);
      expected.setDate(expected.getDate() - i);

      const logDate = new Date(logs[i].date);
      logDate.setHours(0, 0, 0, 0);

      if (logDate.getTime() === expected.getTime()) {
        streak++;
      } else {
        break;
      }
    }

    return streak;
  }

  async getWeeklySummary(userId: string) {
    const habits = await this.prisma.habit.findMany({
      where: { userId, archivedAt: null, active: true },
      select: { id: true, name: true },
    });

    if (habits.length === 0) {
      return {
        todayCompleted: 0,
        todayTotal: 0,
        bestStreak: 0,
        bestStreakHabit: null,
        weeklyRate: 0,
      };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekStart = this.weekStart();

    const todayLogs = await this.prisma.habitLog.findMany({
      where: {
        habitId: { in: habits.map((h) => h.id) },
        date: today,
      },
    });

    const todayCompleted = new Set(todayLogs.map((l) => l.habitId)).size;

    let bestStreak = 0;
    let bestStreakHabit: string | null = null;

    for (const habit of habits) {
      const streak = await this.getStreak(userId, habit.id);
      if (streak > bestStreak) {
        bestStreak = streak;
        bestStreakHabit = habit.name;
      }
    }

    const weekLogs = await this.prisma.habitLog.findMany({
      where: {
        habitId: { in: habits.map((h) => h.id) },
        date: { gte: weekStart },
      },
    });

    const daysElapsed = Math.floor((today.getTime() - weekStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const maxPossible = habits.length * daysElapsed;
    const weeklyRate = maxPossible > 0 ? Math.round((weekLogs.length / maxPossible) * 100) : 0;

    return {
      todayCompleted,
      todayTotal: habits.length,
      bestStreak,
      bestStreakHabit,
      weeklyRate,
    };
  }

  private weekStart(): Date {
    const now = new Date();
    const day = now.getDay();
    const diff = day === 0 ? 6 : day - 1;
    const monday = new Date(now);
    monday.setDate(now.getDate() - diff);
    monday.setHours(0, 0, 0, 0);
    return monday;
  }
}
