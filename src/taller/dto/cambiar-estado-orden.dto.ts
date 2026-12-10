import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EstadoOrdenTaller } from '@prisma/client';
import {
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class CambiarEstadoOrdenDto {
  @ApiProperty({ enum: EstadoOrdenTaller })
  @IsEnum(EstadoOrdenTaller)
  estado: EstadoOrdenTaller;

  @ApiPropertyOptional({
    description:
      'Fecha/hora de entrega o término (obligatorio al pasar a LISTO o DESPACHADO)',
  })
  @IsOptional()
  @IsISO8601()
  fechaTermino?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601()
  fechaPromesa?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601()
  fechaDespacho?: string;

  @ApiPropertyOptional({
    description: 'Descripción del trabajo realizado (obligatorio en LISTO)',
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  trabajoRealizado?: string;

  @ApiPropertyOptional({
    description:
      'Motivo u observaciones (obligatorio al cancelar si aún no está en la ficha)',
  })
  @IsOptional()
  @IsString()
  observacionesAsesor?: string;
}
