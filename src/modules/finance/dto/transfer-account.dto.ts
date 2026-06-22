import { IsUUID } from 'class-validator';

export class TransferAccountDto {
  @IsUUID()
  targetAccountId: string;
}
