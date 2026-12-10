import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EstadoOrdenTaller } from '@prisma/client';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateOrdenIngresoDto {
  @ApiPropertyOptional({
    enum: EstadoOrdenTaller,
    default: EstadoOrdenTaller.EN_TALLER,
  })
  @IsOptional()
  @IsEnum(EstadoOrdenTaller)
  estado?: EstadoOrdenTaller;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  clienteId?: string;

  @ApiProperty({ example: 'Carlos Mendoza' })
  @IsString()
  @IsNotEmpty({ message: 'El nombre del cliente es obligatorio' })
  clienteNombre: string;

  @ApiPropertyOptional({ example: '7777-8888' })
  @IsOptional()
  @IsString()
  clienteTelefono?: string;

  @ApiPropertyOptional({ example: 'carlos@correo.sv' })
  @IsOptional()
  @IsString()
  clienteCorreo?: string;

  @ApiPropertyOptional({ example: 'Luis Hernández' })
  @IsOptional()
  @IsString()
  asesorServicio?: string;

  @ApiProperty({ example: 'Toyota' })
  @IsString()
  @IsNotEmpty({ message: 'La marca del vehículo es obligatoria' })
  marca: string;

  @ApiProperty({ example: 'Corolla' })
  @IsString()
  @IsNotEmpty({ message: 'El modelo del vehículo es obligatorio' })
  modelo: string;

  @ApiPropertyOptional({ example: 2021 })
  @IsOptional()
  @IsInt()
  @Min(1950)
  @Max(2100)
  anio?: number;

  @ApiProperty({ example: 'P123-456' })
  @IsString()
  @IsNotEmpty({ message: 'La placa del vehículo es obligatoria' })
  placa: string;

  @ApiPropertyOptional({ example: 84500 })
  @IsOptional()
  @IsInt()
  @Min(0)
  kilometraje?: number;

  @ApiPropertyOptional({ example: 'Gris Metálico' })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiPropertyOptional({ example: 'GASOLINA' })
  @IsOptional()
  @IsString()
  tipoCombustible?: string;

  @ApiPropertyOptional({ example: 50, minimum: 0, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  nivelCombustible?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fechaCita?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fechaIngreso?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fechaPromesa?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fechaDespacho?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  inspeccion?: Record<string, string>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  accesorios?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  danos?: Array<Record<string, unknown>>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  observacionesAsesor?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  motivoIngreso?: string;

  @ApiPropertyOptional({
    description: 'Motivo o trabajo solicitado por el cliente',
  })
  @IsOptional()
  @IsString()
  trabajoSolicitado?: string;

  @ApiPropertyOptional({ description: 'Trabajo realizado al cerrar la orden' })
  @IsOptional()
  @IsString()
  trabajoRealizado?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fechaTermino?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  facturaDteId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  firmaCliente?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  firmaAsesor?: string;
}
