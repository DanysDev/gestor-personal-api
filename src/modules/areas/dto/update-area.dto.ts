import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { AreaKind } from '@prisma/client';

export class UpdateAreaDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsEnum(AreaKind)
  kind?: AreaKind;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  color?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  icon?: string;
}
