import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentOrg } from '../../core/auth/decorators/current-org.decorator';
import { CurrentUser } from '../../core/auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../core/auth/guards/jwt-auth.guard';
import { MailService } from '../../core/mail/mail.service';
import { CreateDteBorradorDto } from './dto/create-dte-borrador.dto';
import { InvalidarDteDto } from './dto/invalidar-dte.dto';
import { DtePdfService } from './dte-pdf.service';
import { DtesService } from './dtes.service';

@ApiTags('DTEs / Facturación')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller(['dtes', 'dte'])
export class DtesController {
  private readonly logger = new Logger(DtesController.name);

  constructor(
    private readonly dtesService: DtesService,
    private readonly dtePdfService: DtePdfService,
    private readonly mailService: MailService,
  ) {}

  private tipoDteLabel(tipo?: string) {
    if (tipo === '03') return 'Comprobante de Crédito Fiscal (CCF)';
    if (tipo === '05') return 'Nota de Crédito (NC)';
    if (tipo === '06') return 'Nota de Débito (ND)';
    if (tipo === '14') return 'Factura de Sujeto Excluido (FSE)';
    return 'Factura Electrónica (FE)';
  }

  private async dispatchDteEmail(
    organizationId: string,
    dte: any,
    toEmail: string,
  ) {
    const pdfBuffer = await this.dtePdfService.generatePdf(
      organizationId,
      dte.id,
    );
    const emisorNombre =
      dte.jsonOriginal?.emisor?.nombreComercial ||
      dte.jsonOriginal?.emisor?.nombre ||
      'Taller Automotriz';
    const receptorNombre =
      dte.receptor?.nombre ||
      dte.jsonOriginal?.receptor?.nombre ||
      'Cliente';
    const totalPagar = Number(
      dte.totalPagar ?? dte.resumen?.totalPagar ?? 0,
    );

    return this.mailService.sendDteComprobante({
      to: toEmail,
      emisorNombre,
      receptorNombre,
      tipoDteLabel: this.tipoDteLabel(dte.tipoDte),
      numeroControl: dte.numeroControl,
      codigoGeneracion: dte.codigoGeneracion,
      selloRecibido: dte.selloRecibido,
      fecEmi: dte.fecEmi,
      totalPagar,
      pdfBuffer,
      dteJson: dte.jsonOriginal ?? {},
    });
  }

  @Post('borrador')
  @ApiOperation({
    summary:
      'Crear y persistir un nuevo DTE en estado BORRADOR con correlativo oficial',
  })
  @ApiResponse({ status: 201, description: 'Borrador de DTE creado con éxito' })
  crearBorrador(
    @CurrentOrg() organizationId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: CreateDteBorradorDto,
  ) {
    return this.dtesService.crearBorrador(organizationId, userId, dto);
  }

  @Post('previsualizar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Previsualizar y calcular DTE sin consumir correlativo ni guardar en BD',
  })
  @ApiResponse({ status: 200, description: 'JSON y cálculos proyectados' })
  previsualizar(
    @CurrentOrg() organizationId: string,
    @Body() dto: CreateDteBorradorDto,
  ) {
    return this.dtesService.previsualizarJson(organizationId, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar documentos tributarios electrónicos de la organización',
  })
  @ApiQuery({ name: 'estado', required: false, example: 'BORRADOR' })
  @ApiQuery({ name: 'tipoDte', required: false, example: '01' })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Buscar por número de control o código de generación',
  })
  @ApiQuery({ name: 'limit', required: false, example: 50 })
  @ApiQuery({ name: 'offset', required: false, example: 0 })
  @ApiResponse({ status: 200, description: 'Listado de DTEs' })
  listar(
    @CurrentOrg() organizationId: string,
    @Query('estado') estado?: string,
    @Query('tipoDte') tipoDte?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.dtesService.listar(organizationId, {
      estado,
      tipoDte,
      search,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'Consultar detalle completo de un DTE por UUID o código de generación',
  })
  @ApiResponse({
    status: 200,
    description: 'Detalle del comprobante y JSON almacenado',
  })
  obtenerPorId(@CurrentOrg() organizationId: string, @Param('id') id: string) {
    return this.dtesService.obtenerPorId(organizationId, id);
  }

  @Get(':id/pdf')
  @ApiOperation({
    summary:
      'Descargar representación gráfica oficial del DTE en formato PDF con QR oficial',
  })
  @ApiResponse({ status: 200, description: 'Archivo binario PDF generado' })
  async descargarPdf(
    @CurrentOrg() organizationId: string,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const buffer = await this.dtePdfService.generatePdf(organizationId, id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="DTE-${id}.pdf"`);
    res.setHeader('Content-Length', buffer.length);
    res.end(buffer);
  }

  @Post(':id/transmitir')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Transmitir DTE firmado al Ministerio de Hacienda y obtener Sello de Recepción oficial',
    description:
      'Envía el DTE firmado (JWS) a /fesv/recepciondte cuando MH_TRANSMISSION_ENABLED=true y persiste la respuesta cruda del MH en respuestaMh (estado PROCESADO, OBSERVADO o RECHAZADO).',
  })
  @ApiResponse({
    status: 200,
    description:
      'Comprobante procesado/observado/rechazado con respuestaMh del Ministerio de Hacienda',
  })
  async transmitir(@CurrentOrg() organizationId: string, @Param('id') id: string) {
    const result = await this.dtesService.transmitirDte(organizationId, id);
    const recipientEmail = result?.receptor?.correo?.trim();
    const okStates = ['PROCESADO', 'TRANSMITIDO', 'OBSERVADO'];

    if (
      recipientEmail &&
      okStates.includes(result?.estado) &&
      this.mailService.isConfigured()
    ) {
      try {
        const mailRes = await this.dispatchDteEmail(
          organizationId,
          result,
          recipientEmail,
        );
        return { ...result, emailEnviado: mailRes.sent };
      } catch (err) {
        this.logger.warn(
          `No se pudo enviar DTE ${result.numeroControl} a ${recipientEmail}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    return result;
  }

  @Post(':id/enviar-correo')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Enviar comprobante DTE (PDF + JSON) por correo electrónico',
  })
  async enviarCorreo(
    @CurrentOrg() organizationId: string,
    @Param('id') id: string,
    @Body() body?: { email?: string },
  ) {
    const dte = await this.dtesService.obtenerPorId(organizationId, id);
    if (dte.estado === 'BORRADOR') {
      throw new BadRequestException(
        'Firma o transmite la factura antes de enviarla por correo.',
      );
    }

    const to = body?.email?.trim() || dte.receptor?.correo?.trim();
    if (!to) {
      throw new BadRequestException(
        'El receptor no tiene correo registrado. Ingresa una dirección de correo.',
      );
    }

    const mailRes = await this.dispatchDteEmail(organizationId, dte, to);
    if (!mailRes.sent) {
      throw new BadRequestException(
        mailRes.reason || 'No se pudo enviar el correo electrónico.',
      );
    }

    return mailRes;
  }

  @Post(':id/sincronizar-mh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Consultar estado del DTE en el MH (consultadte) y actualizar estado/sello en BD',
  })
  @ApiResponse({ status: 200, description: 'Estado sincronizado desde el MH' })
  sincronizarMh(
    @CurrentOrg() organizationId: string,
    @Param('id') id: string,
  ) {
    return this.dtesService.sincronizarEstadoMh(organizationId, id);
  }

  @Post(':id/invalidar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Invalidar o anular un DTE previamente firmado o transmitido (Evento de Invalidación MH)',
  })
  @ApiResponse({
    status: 200,
    description: 'Comprobante invalidado con sello de evento',
  })
  invalidar(
    @CurrentOrg() organizationId: string,
    @CurrentUser('userId') userId: string,
    @Param('id') id: string,
    @Body() dto: InvalidarDteDto,
  ) {
    return this.dtesService.invalidarDte(
      organizationId,
      id,
      dto?.motivo || 'Anulación administrativa o a solicitud del cliente',
      userId,
    );
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Eliminar un comprobante en estado BORRADOR',
  })
  @ApiResponse({ status: 200, description: 'Borrador eliminado' })
  eliminarBorrador(
    @CurrentOrg() organizationId: string,
    @Param('id') id: string,
  ) {
    return this.dtesService.eliminarBorrador(organizationId, id);
  }
}
