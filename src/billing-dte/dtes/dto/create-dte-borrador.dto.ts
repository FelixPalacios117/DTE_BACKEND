import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class DteReceptorInputDto {
  @ApiPropertyOptional({ example: 'ea991c06-61f9-4366-a1e7-51d3559035ce' })
  @IsOptional()
  @IsString()
  clienteId?: string;

  @ApiPropertyOptional({ example: '13' })
  @IsOptional()
  @IsString()
  tipoDocumento?: string;

  @ApiPropertyOptional({ example: '02456789-1' })
  @IsOptional()
  @IsString()
  numDocumento?: string;

  @ApiPropertyOptional({ example: 'Juan Carlos Meléndez' })
  @IsOptional()
  @IsString()
  nombre?: string;

  @ApiPropertyOptional({ example: 'Taller Hermanos Pérez' })
  @IsOptional()
  @IsString()
  nombreComercial?: string;

  @ApiPropertyOptional({ example: '123456-7' })
  @IsOptional()
  @IsString()
  nrc?: string;

  @ApiPropertyOptional({ example: '7890-1234' })
  @IsOptional()
  @IsString()
  telefono?: string;

  @ApiPropertyOptional({ example: 'juan.melendez@hotmail.com' })
  @IsOptional()
  @IsString()
  correo?: string;

  @ApiPropertyOptional({ example: '45201' })
  @IsOptional()
  @IsString()
  codActividad?: string;

  @ApiPropertyOptional({ example: 'Mantenimiento y reparación de vehículos' })
  @IsOptional()
  @IsString()
  descActividad?: string;

  @ApiPropertyOptional({ example: '06' })
  @IsOptional()
  @IsString()
  direccionDepartamento?: string;

  @ApiPropertyOptional({ example: '14' })
  @IsOptional()
  @IsString()
  direccionMunicipio?: string;

  @ApiPropertyOptional({ example: '01', description: 'Distrito según CAT-013' })
  @IsOptional()
  @IsString()
  direccionDistrito?: string;

  @ApiPropertyOptional({ example: 'Colonia Escalón #15' })
  @IsOptional()
  @IsString()
  direccionComplemento?: string;

  @ApiPropertyOptional()
  @IsOptional()
  direccion?: any;
}

export class DteItemInputDto {
  @ApiPropertyOptional({ example: 'bd02580a-3944-465a-a378-e0fbff141956' })
  @IsOptional()
  @IsString()
  productoId?: string;

  @ApiPropertyOptional({ example: 'SERV-001' })
  @IsOptional()
  @IsString()
  codigo?: string;

  @ApiPropertyOptional({ example: 'Cambio de aceite sintético 5W-30' })
  @IsOptional()
  @IsString()
  descripcion?: string;

  @ApiProperty({ example: 1 })
  @IsNumber()
  @IsPositive({ message: 'La cantidad debe ser mayor a 0' })
  cantidad: number;

  @ApiPropertyOptional({ example: 45.0 })
  @IsOptional()
  @IsNumber()
  @IsPositive({ message: 'El precio unitario debe ser mayor a 0' })
  precioUni?: number;

  @ApiPropertyOptional({ example: 0.0, default: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  montoDescu?: number;

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  tipoItem?: number | string;

  @ApiPropertyOptional({ example: 59, default: 59 })
  @IsOptional()
  uniMedida?: number | string;

  @ApiPropertyOptional({ example: 'GRAVADA' })
  @IsOptional()
  tipoVenta?: 'GRAVADA' | 'EXENTA' | 'NO_SUJETA';

  @ApiPropertyOptional()
  @IsOptional()
  esExenta?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  esNoSujeta?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  tributos?: string[];
}

export class CreateDteBorradorDto {
  @ApiPropertyOptional({ example: '01', default: '01' })
  @IsOptional()
  @IsString()
  tipoDte?: string;

  @ApiPropertyOptional({ example: '0001', default: '0001' })
  @IsOptional()
  @IsString()
  establecimiento?: string;

  @ApiPropertyOptional({ example: '0001', default: '0001' })
  @IsOptional()
  @IsString()
  puntoVenta?: string;

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  condicionOperacion?: number | string;

  @ApiPropertyOptional({ example: '01', default: '01' })
  @IsOptional()
  @IsString()
  formaPago?: string;

  @ApiPropertyOptional({ example: null })
  @IsOptional()
  @IsString()
  numPagoElectronico?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  observaciones?: string;

  @ApiProperty({ type: DteReceptorInputDto })
  @ValidateNested()
  @Type(() => DteReceptorInputDto)
  receptor: DteReceptorInputDto;

  @ApiProperty({ type: [DteItemInputDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'El documento debe contener al menos 1 ítem' })
  @ValidateNested({ each: true })
  @Type(() => DteItemInputDto)
  items: DteItemInputDto[];
}
