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
import { InboxService } from './inbox.service';
import { CreateInboxItemDto } from './dto/create-inbox-item.dto';
import { UpdateInboxItemDto } from './dto/update-inbox-item.dto';
import { QueryInboxDto } from './dto/query-inbox.dto';
import { ConvertToTaskDto } from './dto/convert-to-task.dto';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('inbox')
export class InboxController {
  constructor(private readonly inboxService: InboxService) {}

  @Get()
  list(@CurrentUser('sub') userId: string, @Query() query: QueryInboxDto) {
    return this.inboxService.list(userId, query);
  }

  @Post()
  create(@CurrentUser('sub') userId: string, @Body() dto: CreateInboxItemDto) {
    return this.inboxService.create(userId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateInboxItemDto,
  ) {
    return this.inboxService.update(userId, itemId, dto);
  }

  @Post(':id/archive')
  archive(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) itemId: string,
  ) {
    return this.inboxService.archive(userId, itemId);
  }

  @Delete(':id')
  remove(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) itemId: string,
  ) {
    return this.inboxService.remove(userId, itemId);
  }

  @Post(':id/convert-task')
  convertToTask(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) itemId: string,
    @Body() dto: ConvertToTaskDto,
  ) {
    return this.inboxService.convertToTask(userId, itemId, dto);
  }
}
