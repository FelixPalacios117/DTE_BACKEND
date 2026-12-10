import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class ProductoVarianteDto {
  @ApiProperty({ example: 'Caja automática / CVT' })
  @IsString()
  @IsNotEmpty({ message: 'La etiqueta de la variante es obligatoria' })
  etiqueta: string;

  @ApiPropertyOptional({ example: ['Toyota', 'Honda', 'Nissan'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  marcasCompatibles?: string[];

  @ApiPropertyOptional({ example: 'Corolla, Civic, Sentra' })
  @IsOptional()
  @IsString()
  modelosCompatibles?: string | null;

  @ApiProperty({ example: 45.0 })
  @Type(() => Number)
  @IsNumber({}, { message: 'El precio de la variante debe ser un número' })
  @IsPositive({ message: 'El precio de la variante debe ser positivo' })
  precioUni: number;

  @ApiPropertyOptional({ example: 'Incluye 4 cuartos sintético' })
  @IsOptional()
  @IsString()
  notas?: string | null;
}

export class CreateProductoDto {
  @ApiPropertyOptional({
    example: 'SERV-001',
    description: 'Código interno o SKU opcional del producto o servicio',
  })
  @IsOptional()
  @IsString()
  codigo?: string | null;

  @ApiPropertyOptional({
    example: 'Alineación 4 ruedas',
    description: 'Nombre corto del repuesto o servicio',
  })
  @IsOptional()
  @IsString()
  nombre?: string;

  @ApiPropertyOptional({
    example: 'Alineación y balanceo computarizado 4 ruedas',
  })
  @IsOptional()
  @IsString()
  descripcion?: string;

  @ApiProperty({
    example: 25.0,
    description: 'Precio unitario sin IVA o con IVA según configuración',
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'El precio unitario debe ser un número' })
  @IsPositive({ message: 'El precio unitario debe ser positivo' })
  precioUni: number;

  @ApiPropertyOptional({
    example: 14.5,
    description:
      'Costo de compra o costo interno unitario (opcional, para calcular margen y utilidad)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === null || value === undefined || value === ''
      ? null
      : Number(value),
  )
  @IsNumber({}, { message: 'El costo de compra debe ser un número' })
  @Min(0, { message: 'El costo de compra no puede ser negativo' })
  costoCompra?: number | null;

  @ApiPropertyOptional({
    example: 59,
    default: 59,
    description: 'Unidad de medida según CAT-014 (59=Unidad, 99=Servicio)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La unidad de medida debe ser un número entero' })
  uniMedida?: number;

  @ApiPropertyOptional({
    example: 2,
    default: 1,
    description:
      'Tipo de ítem según MH (1=Bienes, 2=Servicios, 3=Bienes y Servicios)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El tipo de ítem debe ser un entero' })
  tipoItem?: number;

  @ApiPropertyOptional({
    example: ['20'],
    default: ['20'],
    description:
      'Códigos de tributos aplicables según CAT-015 (ej. 20 para IVA 13%)',
  })
  @IsOptional()
  @IsArray({ message: 'Tributos debe ser un arreglo de códigos de tributos' })
  tributos?: string[];

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  controlaStock?: boolean;

  @ApiPropertyOptional({ example: 3, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El stock mínimo debe ser un número entero' })
  @Min(0, { message: 'El stock mínimo no puede ser negativo' })
  stockMinimo?: number;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  @ApiPropertyOptional({
    example: 10,
    default: 0,
    description: 'Existencias en almacén (solo aplica a bienes, tipoItem=1)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La existencia debe ser un número entero' })
  @Min(0, { message: 'La existencia no puede ser negativa' })
  existencia?: number;

  @ApiPropertyOptional({
    type: [ProductoVarianteDto],
    description: 'Precios variables por marca, modelo o tipo de vehículo/caja',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductoVarianteDto)
  variantes?: ProductoVarianteDto[];
}
