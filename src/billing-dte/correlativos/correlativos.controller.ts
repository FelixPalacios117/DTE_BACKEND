import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentOrg } from '../../core/auth/decorators/current-org.decorator';
import { Roles } from '../../core/auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../core/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../core/auth/guards/roles.guard';
import { CorrelativosService } from './correlativos.service';
import { AjustarCorrelativoDto } from './dto/ajustar-correlativo.dto';

@ApiTags('Correlativos DTE')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('correlativos')
export class CorrelativosController {
  constructor(private readonly correlativosService: CorrelativosService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar secuencias de correlativos activas de la organización',
  })
  @ApiResponse({ status: 200, description: 'Lista de correlativos' })
  listar(@CurrentOrg() organizationId: string) {
    return this.correlativosService.listarCorrelativos(organizationId);
  }

  @Get('siguiente')
  @ApiOperation({
    summary:
      'Consultar cuál será el siguiente correlativo y número de control sin incrementarlo',
  })
  @ApiQuery({
    name: 'tipoDte',
    example: '01',
    description: 'Tipo de DTE según CAT-002 (01=Factura, 03=CCF, etc.)',
  })
  @ApiQuery({ name: 'establecimiento', example: '0001', required: false })
  @ApiQuery({ name: 'puntoVenta', example: '0001', required: false })
  @ApiResponse({ status: 200, description: 'Siguiente correlativo proyectado' })
  siguiente(
    @CurrentOrg() organizationId: string,
    @Query('tipoDte') tipoDte: string,
    @Query('establecimiento') establecimiento = '0001',
    @Query('puntoVenta') puntoVenta = '0001',
  ) {
    return this.correlativosService.getSiguienteCorrelativo(
      organizationId,
      tipoDte || '01',
      establecimiento,
      puntoVenta,
    );
  }

  @Post('ajustar')
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Ajustar o inicializar un correlativo (Solo Administrador)',
  })
  @ApiResponse({ status: 200, description: 'Correlativo ajustado' })
  ajustar(
    @CurrentOrg() organizationId: string,
    @Body() dto: AjustarCorrelativoDto,
  ) {
    return this.correlativosService.ajustarCorrelativo(
      organizationId,
      dto.tipoDte,
      dto.establecimiento,
      dto.puntoVenta,
      dto.ultimoNumero,
    );
  }
}
