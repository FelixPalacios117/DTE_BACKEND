import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class MhCredentialsDto {
  @ApiProperty({
    example: '06141108901023',
    description: 'Usuario o NIT asignado por MH',
  })
  @IsString()
  @IsNotEmpty({ message: 'El usuario MH es requerido' })
  mhUser: string;

  @ApiProperty({
    example: 'ClaveSecretaApiMH2026$',
    description: 'Contraseña para API de recepción del MH',
  })
  @IsString()
  @IsNotEmpty({ message: 'La contraseña MH es requerida' })
  mhPassword: string;
}
