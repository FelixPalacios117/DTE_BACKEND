import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class UploadCertificateDto {
  @ApiPropertyOptional({
    description:
      'Contenido del archivo de certificado .p12 codificado en Base64',
  })
  @IsOptional()
  @IsString()
  certificateP12Base64?: string;

  @ApiPropertyOptional({ description: 'Alias para el archivo Base64' })
  @IsOptional()
  @IsString()
  certificate?: string;

  @ApiPropertyOptional({ description: 'Contraseña del archivo .p12' })
  @IsOptional()
  @IsString()
  certificatePassword?: string;

  @ApiPropertyOptional({
    description: 'Alias para la contraseña del archivo .p12',
  })
  @IsOptional()
  @IsString()
  password?: string;
}
