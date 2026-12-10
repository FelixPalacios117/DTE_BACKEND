import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentOrg } from '../../core/auth/decorators/current-org.decorator';
import { JwtAuthGuard } from '../../core/auth/guards/jwt-auth.guard';
import { FirmaService } from './firma.service';

@ApiTags('Firma Digital JWS')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller(['dtes', 'dte'])
export class FirmaController {
  constructor(private readonly firmaService: FirmaService) {}

  @Post(':id/firmar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Firmar digitalmente un DTE borrador con RS512 y certificado .p12 (Fase 4)',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID del DTE o código de generación oficial',
  })
  @ApiResponse({
    status: 200,
    description: 'Comprobante firmado con éxito en formato JWS',
  })
  firmar(@CurrentOrg() organizationId: string, @Param('id') id: string) {
    return this.firmaService.firmarDte(organizationId, id);
  }

  @Get(':id/jws')
  @ApiOperation({
    summary: 'Consultar token JWS compacto del comprobante firmado',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID del DTE o código de generación oficial',
  })
  @ApiResponse({ status: 200, description: 'Token JWS firmado' })
  obtenerJws(@CurrentOrg() organizationId: string, @Param('id') id: string) {
    return this.firmaService.obtenerFirmaJws(organizationId, id);
  }
}
