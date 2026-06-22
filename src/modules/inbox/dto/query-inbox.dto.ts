import { IsEnum, IsOptional } from 'class-validator';
import { InboxItemStatus, InboxItemType } from '@prisma/client';

export class QueryInboxDto {
  @IsOptional()
  @IsEnum(InboxItemStatus)
  status?: InboxItemStatus;

  @IsOptional()
  @IsEnum(InboxItemType)
  suggestedType?: InboxItemType;
}
