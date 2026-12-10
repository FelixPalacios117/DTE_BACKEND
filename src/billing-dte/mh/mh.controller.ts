import {
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentOrg } from '../../core/auth/decorators/current-org.decorator';
import { Roles } from '../../core/auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../core/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../core/auth/guards/roles.guard';
import { MhAuthService } from './mh-auth.service';

@ApiTags('Ministerio de Hacienda')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('mh')
export class MhController {
  constructor(private readonly mhAuthService: MhAuthService) {}

  @Post('probar-auth')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Autenticar contra POST /seguridad/auth del MH (credenciales guardadas en emisor)',
  })
  @ApiResponse({
    status: 200,
    description: 'Token obtenido; no expone el JWT al cliente',
  })
  async probarAuth(@CurrentOrg() organizationId: string) {
    const auth = await this.mhAuthService.authenticate(organizationId);
    const ambienteLabel =
      auth.ambiente === '01' ? 'producción (01)' : 'pruebas (00)';
    return {
      ok: true,
      ambiente: auth.ambiente,
      tokenExpiresAt: auth.expiresAt.toISOString(),
      message: `Autenticación exitosa con el Ministerio de Hacienda — ambiente ${ambienteLabel}.`,
    };
  }
}
