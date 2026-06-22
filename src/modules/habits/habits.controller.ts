import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { HabitsService } from './habits.service';
import { CreateHabitDto } from './dto/create-habit.dto';
import { UpdateHabitDto } from './dto/update-habit.dto';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('habits')
export class HabitsController {
  constructor(private readonly habitsService: HabitsService) {}

  @Get()
  list(@CurrentUser('sub') userId: string) {
    return this.habitsService.list(userId);
  }

  @Get('summary')
  summary(@CurrentUser('sub') userId: string) {
    return this.habitsService.getWeeklySummary(userId);
  }

  @Post()
  create(@CurrentUser('sub') userId: string, @Body() dto: CreateHabitDto) {
    return this.habitsService.create(userId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) habitId: string,
    @Body() dto: UpdateHabitDto,
  ) {
    return this.habitsService.update(userId, habitId, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) habitId: string,
  ) {
    return this.habitsService.remove(userId, habitId);
  }

  @Post(':id/check-in')
  checkIn(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) habitId: string,
    @Query('date') date?: string,
  ) {
    return this.habitsService.checkIn(userId, habitId, date);
  }

  @Get(':id/streak')
  streak(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) habitId: string,
  ) {
    return this.habitsService.getStreak(userId, habitId);
  }
}
