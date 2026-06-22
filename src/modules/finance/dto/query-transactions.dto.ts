import { IsEnum, IsOptional, IsString, Matches } from 'class-validator';

export class QueryTransactionsDto {
  /** Formato YYYY-MM. Si no se pasa, devuelve todas las transacciones. */
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}$/)
  month?: string;

  /** Filtra por tipo. Si no se pasa, devuelve ambos tipos. */
  @IsOptional()
  @IsEnum(['INGRESO', 'GASTO'])
  type?: 'INGRESO' | 'GASTO';
}
