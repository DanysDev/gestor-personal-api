import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { GoalsService } from './goals.service';
import { CreateGoalDto } from './dto/create-goal.dto';
import { UpdateGoalDto } from './dto/update-goal.dto';
import { CreateMilestoneDto } from './dto/create-milestone.dto';
import { UpdateMilestoneDto } from './dto/update-milestone.dto';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('goals')
export class GoalsController {
  constructor(private readonly goalsService: GoalsService) {}

  @Get()
  list(@CurrentUser('sub') userId: string) {
    return this.goalsService.list(userId);
  }

  @Post()
  create(@CurrentUser('sub') userId: string, @Body() dto: CreateGoalDto) {
    return this.goalsService.create(userId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) goalId: string,
    @Body() dto: UpdateGoalDto,
  ) {
    return this.goalsService.update(userId, goalId, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) goalId: string,
  ) {
    return this.goalsService.remove(userId, goalId);
  }

  @Post(':id/milestones')
  createMilestone(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) goalId: string,
    @Body() dto: CreateMilestoneDto,
  ) {
    return this.goalsService.createMilestone(userId, goalId, dto);
  }

  @Patch(':id/milestones/:milestoneId')
  updateMilestone(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) goalId: string,
    @Param('milestoneId', ParseUUIDPipe) milestoneId: string,
    @Body() dto: UpdateMilestoneDto,
  ) {
    return this.goalsService.updateMilestone(userId, goalId, milestoneId, dto);
  }

  @Delete(':id/milestones/:milestoneId')
  removeMilestone(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) goalId: string,
    @Param('milestoneId', ParseUUIDPipe) milestoneId: string,
  ) {
    return this.goalsService.removeMilestone(userId, goalId, milestoneId);
  }
}
