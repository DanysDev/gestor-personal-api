import { IsUUID } from 'class-validator';

export class TransferCategoryDto {
  @IsUUID()
  targetCategoryId: string;
}
