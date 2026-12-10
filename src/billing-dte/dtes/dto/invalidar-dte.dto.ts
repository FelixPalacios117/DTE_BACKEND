import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class InvalidarDteDto {
  @ApiPropertyOptional({
    example: 'Anulación por error en emisión o solicitud del cliente',
    description:
      'Motivo oficial de la anulación ante el Ministerio de Hacienda',
  })
  @IsOptional()
  @IsString()
  motivo?: string;
}
