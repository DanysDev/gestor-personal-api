import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(userId: string) {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const todayDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = this.weekStart();

    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const [
      todayTasks,
      pendingTasksCount,
      completedTodayCount,
      inboxPending,
      inboxExpenses,
      activeHabits,
      habitLogsToday,
      habitLogsWeek,
      activeGoals,
      monthTransactions,
    ] = await Promise.all([
      this.prisma.task.findMany({
        where: {
          userId,
          archivedAt: null,
          status: { not: 'COMPLETADA' },
          OR: [
            { dueDate: { gte: todayStart, lt: todayEnd } },
            { dueDate: null },
          ],
        },
        orderBy: [{ priority: 'desc' }, { dueDate: 'asc' }],
        take: 5,
        include: {
          area: { select: { id: true, name: true, color: true } },
        },
      }),
      this.prisma.task.count({
        where: {
          userId,
          archivedAt: null,
          status: { not: 'COMPLETADA' },
        },
      }),
      this.prisma.task.count({
        where: {
          userId,
          archivedAt: null,
          status: 'COMPLETADA',
          completedAt: { gte: todayStart, lt: todayEnd },
        },
      }),
      this.prisma.inboxItem.count({
        where: {
          userId,
          archivedAt: null,
          status: 'PENDIENTE',
        },
      }),
      this.prisma.inboxItem.count({
        where: {
          userId,
          archivedAt: null,
          status: 'PENDIENTE',
          suggestedType: 'EXPENSE',
        },
      }),
      this.prisma.habit.findMany({
        where: { userId, archivedAt: null, active: true },
        select: { id: true, name: true },
      }),
      this.prisma.habitLog.findMany({
        where: {
          habit: { userId, active: true },
          date: todayDateOnly,
        },
        select: { habitId: true },
      }),
      this.prisma.habitLog.findMany({
        where: {
          habit: { userId, active: true },
          date: { gte: weekStart },
        },
        select: { habitId: true, date: true },
      }),
      this.prisma.goal.findMany({
        where: { userId, archivedAt: null, status: 'ACTIVA' },
        select: { id: true, title: true, progress: true, areaId: true, area: { select: { name: true } } },
        orderBy: { progress: 'desc' },
        take: 3,
      }),
      this.prisma.transaction.findMany({
        where: { userId, date: { gte: monthStart, lte: monthEnd } },
        select: { type: true, amount: true },
      }),
    ]);

    const financeIncome = monthTransactions
      .filter((t) => t.type === 'INGRESO')
      .reduce((s, t) => s + Number(t.amount), 0);
    const financeExpenses = monthTransactions
      .filter((t) => t.type === 'GASTO')
      .reduce((s, t) => s + Number(t.amount), 0);

    const habitCompletedToday = new Set(habitLogsToday.map((l) => l.habitId)).size;
    const daysElapsed = Math.floor((todayDateOnly.getTime() - weekStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const maxHabitChecks = activeHabits.length * daysElapsed;
    const habitWeeklyRate = maxHabitChecks > 0 ? Math.round((habitLogsWeek.length / maxHabitChecks) * 100) : 0;

    return {
      date: now.toISOString(),
      greeting: this.getGreeting(now),
      tasks: {
        today: todayTasks,
        pendingCount: pendingTasksCount,
        completedToday: completedTodayCount,
      },
      inbox: {
        pendingCount: inboxPending,
        expensesPending: inboxExpenses,
      },
      habits: {
        available: true,
        todayCompleted: habitCompletedToday,
        todayTotal: activeHabits.length,
        weeklyRate: habitWeeklyRate,
        habits: activeHabits.map((h) => ({
          id: h.id,
          name: h.name,
          doneToday: habitLogsToday.some((l) => l.habitId === h.id),
        })),
      },
      goals: {
        available: true,
        activeCount: activeGoals.length,
        goals: activeGoals,
      },
      modules: {
        finance: {
          available: monthTransactions.length > 0,
          balance: financeIncome - financeExpenses,
          totalIncome: financeIncome,
          totalExpenses: financeExpenses,
        },
        reviews: { available: false },
      },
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

  private getGreeting(now: Date): string {
    const hour = now.getHours();
    if (hour < 12) return 'Buenos dias';
    if (hour < 20) return 'Buenas tardes';
    return 'Buenas noches';
  }
}
