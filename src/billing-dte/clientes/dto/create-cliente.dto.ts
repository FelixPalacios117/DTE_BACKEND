import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';

export class CreateClienteDto {
  @ApiProperty({
    example: '13',
    description:
      'Tipo de documento según CAT-002 (13=DUI, 36=NIT, 02=Pasaporte)',
  })
  @IsString()
  @IsNotEmpty({ message: 'El tipo de documento es obligatorio' })
  tipoDocumento: string;

  @ApiProperty({
    example: '01234567-8',
    description: 'Número de documento de identificación',
  })
  @IsString()
  @IsNotEmpty({ message: 'El número de documento es obligatorio' })
  numDocumento: string;

  @ApiPropertyOptional({
    example: '123456-7',
    description: 'Número de Registro de Contribuyente (NRC), si aplica',
  })
  @IsOptional()
  @IsString()
  nrc?: string;

  @ApiProperty({
    example: 'Carlos Alberto Rivas',
    description: 'Nombre completo o Razón Social',
  })
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  nombre: string;

  @ApiPropertyOptional({ example: 'Rivas Repuestos' })
  @IsOptional()
  @IsString()
  nombreComercial?: string;

  @ApiPropertyOptional({ example: '7777-8888' })
  @IsOptional()
  @IsString()
  telefono?: string;

  @ApiPropertyOptional({ example: 'carlos.rivas@gmail.com' })
  @IsOptional()
  @Transform(({ value }) =>
    !value || typeof value !== 'string' || value.trim() === ''
      ? undefined
      : value.trim().toLowerCase(),
  )
  @ValidateIf(
    (o) => o.correo !== undefined && o.correo !== null && o.correo !== '',
  )
  @IsEmail({}, { message: 'Correo inválido' })
  correo?: string;

  @ApiPropertyOptional({
    example: '45200',
    description: 'Actividad económica según CAT-019 (para CCF)',
  })
  @IsOptional()
  @IsString()
  codActividad?: string;

  @ApiPropertyOptional({ example: 'Mantenimiento automotriz' })
  @IsOptional()
  @IsString()
  descActividad?: string;

  @ApiPropertyOptional({
    example: '06',
    description: 'Departamento según CAT-012',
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

  @ApiPropertyOptional({ example: 'Final 75 Av Norte #502' })
  @IsOptional()
  @IsString()
  direccionComplemento?: string;

  @ApiPropertyOptional({
    description: 'Objeto de dirección anidado',
    example: {
      departamento: '06',
      municipio: '14',
      distrito: '01',
      complemento: 'Colonia Escalón #15',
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
