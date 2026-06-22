import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { InboxItemType } from '@prisma/client';

export class CreateInboxItemDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  content!: string;

  @IsOptional()
  @IsEnum(InboxItemType)
  suggestedType?: InboxItemType;
}
