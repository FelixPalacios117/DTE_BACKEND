import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({ description: 'Refresh token obtenido en el login o registro' })
  @IsString()
  @IsNotEmpty({ message: 'El refreshToken es requerido' })
  refreshToken: string;
}
