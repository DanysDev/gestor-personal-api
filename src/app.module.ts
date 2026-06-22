import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { CommonModule } from './common/common.module';
import { AuthModule } from './auth/auth.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { InboxModule } from './modules/inbox/inbox.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { AreasModule } from './modules/areas/areas.module';
import { GoalsModule } from './modules/goals/goals.module';
import { HabitsModule } from './modules/habits/habits.module';
import { FinanceModule } from './modules/finance/finance.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { SettingsModule } from './modules/settings/settings.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    CommonModule,
    AuthModule,
    TasksModule,
    InboxModule,
    DashboardModule,
    AreasModule,
    GoalsModule,
    HabitsModule,
    FinanceModule,
    ReviewsModule,
    SettingsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
