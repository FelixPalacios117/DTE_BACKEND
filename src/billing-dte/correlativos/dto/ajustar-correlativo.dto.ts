import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export class AjustarCorrelativoDto {
  @ApiProperty({
    example: '01',
    description: 'Tipo de DTE (01=Factura, 03=CCF)',
  })
  @IsString()
  @IsNotEmpty()
  tipoDte: string;

  @ApiProperty({
    example: '0001',
    description: 'Código de establecimiento de 4 dígitos',
  })
  @IsString()
  @IsNotEmpty()
  establecimiento: string;

  @ApiProperty({
    example: '0001',
    description: 'Código de punto de venta de 4 dígitos',
  })
  @IsString()
  @IsNotEmpty()
  puntoVenta: string;

  @ApiProperty({
    example: 100,
    description: 'Último número emitido para reiniciar o ajustar la secuencia',
  })
  @IsInt()
  @Min(0, { message: 'El correlativo no puede ser negativo' })
  ultimoNumero: number;
}
