import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class UpdateEmisorDto {
  @ApiProperty({ example: '0614-110890-102-3' })
  @IsString()
  @IsNotEmpty({ message: 'El NIT es obligatorio' })
  nit: string;

  @ApiProperty({ example: '123456-7' })
  @IsString()
  @IsNotEmpty({ message: 'El NRC es obligatorio' })
  nrc: string;

  @ApiProperty({ example: 'TALLER AUTOMOTRIZ S.A. DE C.V.' })
  @IsString()
  @IsNotEmpty({ message: 'El nombre o razón social es obligatorio' })
  nombre: string;

  @ApiPropertyOptional({ example: 'Taller Hermanos Pérez' })
  @IsOptional()
  @IsString()
  nombreComercial?: string;

  @ApiProperty({ example: '2222-3333' })
  @IsString()
  @IsNotEmpty({ message: 'El teléfono es obligatorio' })
  telefono: string;

  @ApiProperty({ example: 'facturacion@tallerperez.com' })
  @IsEmail({}, { message: 'Correo inválido' })
  correo: string;

  @ApiProperty({
    example: '45200',
    description: 'Código de actividad económica según CAT-019',
  })
  @IsString()
  @IsNotEmpty({ message: 'El código de actividad es obligatorio' })
  codActividad: string;

  @ApiProperty({
    example: 'Mantenimiento y reparación de vehículos automotores',
  })
  @IsString()
  @IsNotEmpty({ message: 'La descripción de actividad es obligatoria' })
  descActividad: string;

  @ApiPropertyOptional({
    example: '01',
    description: 'Tipo de establecimiento según CAT-009',
  })
  @IsOptional()
  @IsString()
  tipoEstablecimiento?: string;

  @ApiPropertyOptional({
    example: '00',
    description: '00=Pruebas, 01=Producción',
  })
  @IsOptional()
  @IsIn(['00', '01'], {
    message: 'Ambiente debe ser 00 (Pruebas) o 01 (Producción)',
  })
  ambiente?: string;

  @ApiPropertyOptional({
    example: '06',
    description: 'Departamento según CAT-012 (e.g. 06 San Salvador)',
  })
  @IsOptional()
  @IsString()
  direccionDepartamento?: string;

  @ApiPropertyOptional({
    example: '14',
    description: 'Municipio de El Salvador',
  })
  @IsOptional()
  @IsString()
  direccionMunicipio?: string;

  @ApiPropertyOptional({
    example: '01',
    description: 'Distrito según CAT-013 (Normativa 2.0)',
  })
  @IsOptional()
  @IsString()
  direccionDistrito?: string;

  @ApiPropertyOptional({
    example: 'Calle Los Sisimiles #123, Colonia Miramonte',
  })
  @IsOptional()
  @IsString()
  direccionComplemento?: string;

  @ApiPropertyOptional({
    description: 'Objeto de dirección anidado',
    example: {
      departamento: '06',
      municipio: '14',
      distrito: '01',
      complemento: 'Colonia Escalón #123',
    },
  })
  @IsOptional()
  direccion?: {
    departamento?: string;
    municipio?: string;
    distrito?: string;
    complemento?: string;
  };
}
