import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { InboxItemStatus, InboxItemType } from '@prisma/client';

export class UpdateInboxItemDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  content?: string;

  @IsOptional()
  @IsEnum(InboxItemType)
  suggestedType?: InboxItemType;

  @IsOptional()
  @IsEnum(InboxItemStatus)
  status?: InboxItemStatus;

  @IsOptional()
  @IsString()
  convertedEntityType?: string;

  @IsOptional()
  @IsUUID()
  convertedEntityId?: string;
}
