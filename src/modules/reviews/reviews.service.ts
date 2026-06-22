import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async getWeeklyReview(userId: string, weekOffset: number = 0) {
    const { start, end } = this.getWeekRange(weekOffset);

    const [
      completedTasks,
      createdThisWeek,
      pendingTasksCount,
      postponedTasksCount,
      activeHabits,
      habitLogs,
      weekTransactions,
      activeGoals,
      completedMilestones,
      capturedIdeas,
      processedInbox,
      pendingInbox,
    ] = await Promise.all([
      this.prisma.task.findMany({
        where: {
          userId,
          archivedAt: null,
          status: 'COMPLETADA',
          completedAt: { gte: start, lte: end },
        },
        select: {
          id: true,
          title: true,
          priority: true,
          completedAt: true,
          area: { select: { name: true, color: true } },
        },
        orderBy: { completedAt: 'desc' },
      }),
      this.prisma.task.count({
        where: { userId, archivedAt: null, createdAt: { gte: start, lte: end } },
      }),
      this.prisma.task.count({
        where: { userId, archivedAt: null, status: { not: 'COMPLETADA' } },
      }),
      this.prisma.task.count({
        where: {
          userId,
          archivedAt: null,
          status: 'POSPUESTA',
          updatedAt: { gte: start, lte: end },
        },
      }),
      this.prisma.habit.findMany({
        where: { userId, archivedAt: null, active: true },
        select: { id: true, name: true, frequency: true },
      }),
      this.prisma.habitLog.findMany({
        where: {
          habit: { userId, active: true },
          date: { gte: start, lte: end },
        },
        select: { habitId: true, date: true },
      }),
      this.prisma.transaction.findMany({
        where: { userId, date: { gte: start, lte: end } },
        select: {
          type: true,
          amount: true,
          category: { select: { name: true, color: true } },
        },
      }),
      this.prisma.goal.findMany({
        where: { userId, archivedAt: null, status: 'ACTIVA' },
        select: {
          id: true,
          title: true,
          progress: true,
          targetDate: true,
          area: { select: { name: true, color: true } },
        },
        orderBy: { progress: 'desc' },
      }),
      this.prisma.goalMilestone.findMany({
        where: {
          goal: { userId, archivedAt: null },
          status: 'COMPLETADO',
          updatedAt: { gte: start, lte: end },
        },
        select: {
          id: true,
          title: true,
          goal: { select: { id: true, title: true } },
        },
      }),
      this.prisma.inboxItem.count({
        where: {
          userId,
          suggestedType: 'IDEA',
          createdAt: { gte: start, lte: end },
        },
      }),
      this.prisma.inboxItem.count({
        where: {
          userId,
          archivedAt: null,
          status: { not: 'PENDIENTE' },
          updatedAt: { gte: start, lte: end },
        },
      }),
      this.prisma.inboxItem.count({
        where: { userId, archivedAt: null, status: 'PENDIENTE' },
      }),
    ]);

    const daysElapsed = this.getDaysElapsed(start, end);

    const habitByHabit = activeHabits.map((habit) => {
      const completed = habitLogs.filter((l) => l.habitId === habit.id).length;
      const expected = habit.frequency === 'DIARIO' ? daysElapsed : Math.ceil(daysElapsed / 7);
      const rate = expected > 0 ? Math.min(100, Math.round((completed / expected) * 100)) : 0;
      return { id: habit.id, name: habit.name, completedDays: completed, expectedDays: expected, rate };
    });

    const totalExpected = habitByHabit.reduce((s, h) => s + h.expectedDays, 0);
    const totalCompleted = habitByHabit.reduce((s, h) => s + h.completedDays, 0);
    const habitCompletionRate = totalExpected > 0 ? Math.round((totalCompleted / totalExpected) * 100) : 0;

    const income = weekTransactions
      .filter((t) => t.type === 'INGRESO')
      .reduce((s, t) => s + Number(t.amount), 0);
    const expenses = weekTransactions
      .filter((t) => t.type === 'GASTO')
      .reduce((s, t) => s + Number(t.amount), 0);

    const categoryMap = new Map<string, { name: string; color: string | null; spent: number }>();
    for (const t of weekTransactions.filter((t) => t.type === 'GASTO')) {
      const key = t.category?.name ?? 'Sin categoría';
      const prev = categoryMap.get(key);
      if (prev) {
        prev.spent += Number(t.amount);
      } else {
        categoryMap.set(key, { name: key, color: t.category?.color ?? null, spent: Number(t.amount) });
      }
    }
    const topExpenseCategories = [...categoryMap.values()]
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 5);

    return {
      period: {
        start: start.toISOString(),
        end: end.toISOString(),
        weekNumber: this.getWeekNumber(start),
        year: start.getFullYear(),
        weekOffset,
      },
      tasks: {
        completedCount: completedTasks.length,
        completed: completedTasks,
        createdCount: createdThisWeek,
        pendingCount: pendingTasksCount,
        postponedCount: postponedTasksCount,
      },
      habits: {
        completionRate: habitCompletionRate,
        totalExpected,
        totalCompleted,
        byHabit: habitByHabit,
        daysElapsed,
      },
      finance: {
        available: weekTransactions.length > 0,
        totalIncome: income,
        totalExpenses: expenses,
        balance: income - expenses,
        topExpenseCategories,
      },
      goals: {
        activeCount: activeGoals.length,
        goals: activeGoals,
        milestonesCompletedThisWeek: completedMilestones,
      },
      inbox: {
        ideasCaptured: capturedIdeas,
        processed: processedInbox,
        pendingCount: pendingInbox,
      },
    };
  }

  private getWeekRange(weekOffset: number): { start: Date; end: Date } {
    const now = new Date();
    const day = now.getDay();
    const diff = day === 0 ? 6 : day - 1;
    const monday = new Date(now);
    monday.setDate(now.getDate() - diff + weekOffset * 7);
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);
    return { start: monday, end: sunday };
  }

  private getDaysElapsed(start: Date, end: Date): number {
    const now = new Date();
    const effectiveEnd = now < end ? now : end;
    return Math.max(1, Math.ceil((effectiveEnd.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  }

  private getWeekNumber(date: Date): number {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  }
}
