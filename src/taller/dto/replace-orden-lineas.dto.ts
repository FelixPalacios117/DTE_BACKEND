import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class OrdenTallerLineaInputDto {
  @ApiPropertyOptional({
    description: 'Producto del catálogo (repuesto/servicio)',
  })
  @IsOptional()
  @IsUUID()
  productoId?: string | null;

  @ApiProperty({ example: 'Filtro de aceite' })
  @IsString()
  descripcion: string;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  cantidad: number;

  @ApiProperty({ example: 12.5 })
  @Type(() => Number)
  @Min(0)
  precioUni: number;

  @ApiPropertyOptional({ example: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  descuento?: number;
}

export class ReplaceOrdenLineasDto {
  @ApiProperty({ type: [OrdenTallerLineaInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrdenTallerLineaInputDto)
  lineas: OrdenTallerLineaInputDto[];
}
