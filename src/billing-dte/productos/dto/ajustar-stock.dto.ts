import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt } from 'class-validator';

export class AjustarStockDto {
  @ApiProperty({
    example: 1,
    description: 'Cantidad a sumar o restar (entero; negativo para salidas)',
  })
  @Type(() => Number)
  @IsInt({ message: 'La cantidad debe ser un número entero' })
  cantidad: number;
}