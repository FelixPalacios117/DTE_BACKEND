import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { CurrentOrg } from '../core/auth/decorators/current-org.decorator';
import { CurrentUser } from '../core/auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../core/auth/guards/jwt-auth.guard';
import { CambiarEstadoOrdenDto } from './dto/cambiar-estado-orden.dto';
import { CreateOrdenIngresoDto } from './dto/create-orden-ingreso.dto';
import { ReplaceOrdenLineasDto } from './dto/replace-orden-lineas.dto';
import { UpdateOrdenIngresoDto } from './dto/update-orden-ingreso.dto';
import { MAX_FOTO_BYTES } from './taller-storage';
import { TallerService } from './taller.service';

@ApiTags('Taller y Check List de Ingreso')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('taller')
export class TallerController {
  constructor(private readonly tallerService: TallerService) {}

  @Get('agenda')
  @ApiOperation({ summary: 'Agenda del día: citas, en taller y entregas' })
  @ApiQuery({ name: 'fecha', required: false, example: '2026-12-02' })
  @ApiQuery({ name: 'incluirDespachados', required: false, type: Boolean })
  listarAgenda(
    @CurrentOrg() organizationId: string,
    @Query('fecha') fecha?: string,
    @Query('incluirDespachados') incluirDespachados?: string,
  ) {
    const incluir = incluirDespachados === 'true' || incluirDespachados === '1';
    return this.tallerService.listarAgenda(organizationId, fecha, incluir);
  }

  @Get('vehiculos')
  @ApiOperation({ summary: 'Listar vehículos registrados de la organización' })
  @ApiQuery({ name: 'search', required: false })
  listarVehiculos(
    @CurrentOrg() organizationId: string,
    @Query('search') search?: string,
  ) {
    return this.tallerService.listarVehiculos(organizationId, search);
  }

  @Get('vehiculos/:id')
  @ApiOperation({ summary: 'Detalle de un vehículo del taller' })
  obtenerVehiculo(
    @CurrentOrg() organizationId: string,
    @Param('id') id: string,
  ) {
    return this.tallerService.obtenerVehiculo(organizationId, id);
  }

  @Get('vehiculos/:id/historial')
  @ApiOperation({ summary: 'Historial de fichas de ingreso del vehículo' })
  historialVehiculo(
    @CurrentOrg() organizationId: string,
    @Param('id') id: string,
  ) {
    return this.tallerService.historialVehiculo(organizationId, id);
  }

  @Get('clientes/:clienteId/vehiculos')
  @ApiOperation({ summary: 'Vehículos vinculados a un cliente' })
  vehiculosPorCliente(
    @CurrentOrg() organizationId: string,
    @Param('clienteId') clienteId: string,
  ) {
    return this.tallerService.listarVehiculosPorCliente(
      organizationId,
      clienteId,
    );
  }

  @Get('ordenes')
  @ApiOperation({ summary: 'Listar fichas de ingreso y citas del taller' })
  @ApiQuery({ name: 'estado', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'fechaDesde', required: false })
  @ApiQuery({ name: 'fechaHasta', required: false })
  listarOrdenes(
    @CurrentOrg() organizationId: string,
    @Query('estado') estado?: string,
    @Query('search') search?: string,
    @Query('fechaDesde') fechaDesde?: string,
    @Query('fechaHasta') fechaHasta?: string,
  ) {
    return this.tallerService.listarOrdenes(organizationId, {
      estado,
      search,
      fechaDesde,
      fechaHasta,
    });
  }

  @Get('ordenes/:id')
  @ApiOperation({ summary: 'Obtener detalle completo de una ficha de ingreso' })
  obtenerOrden(@CurrentOrg() organizationId: string, @Param('id') id: string) {
    return this.tallerService.obtenerOrden(organizationId, id);
  }

  @Post('ordenes')
  @ApiOperation({ summary: 'Crear nueva cita o ficha de ingreso de vehículo' })
  crearOrden(
    @CurrentOrg() organizationId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: CreateOrdenIngresoDto,
  ) {
    return this.tallerService.crearOrden(organizationId, userId, dto);
  }

  @Patch('ordenes/:id')
  @ApiOperation({ summary: 'Actualizar ficha de ingreso / checklist' })
  actualizarOrden(
    @CurrentOrg() organizationId: string,
    @Param('id') id: string,
    @Body() dto: UpdateOrdenIngresoDto,
  ) {
    return this.tallerService.actualizarOrden(organizationId, id, dto);
  }

  @Patch('ordenes/:id/estado')
  @ApiOperation({ summary: 'Cambiar estado de cita/ingreso/despacho' })
  cambiarEstado(
    @CurrentOrg() organizationId: string,
    @Param('id') id: string,
    @Body() dto: CambiarEstadoOrdenDto,
  ) {
    return this.tallerService.cambiarEstado(organizationId, id, dto);
  }

  @Delete('ordenes/:id')
  @ApiOperation({ summary: 'Eliminar ficha de ingreso' })
  eliminarOrden(@CurrentOrg() organizationId: string, @Param('id') id: string) {
    return this.tallerService.eliminarOrden(organizationId, id);
  }

  @Put('ordenes/:id/lineas')
  @ApiOperation({ summary: 'Reemplazar repuestos/servicios de la ficha' })
  reemplazarLineas(
    @CurrentOrg() organizationId: string,
    @Param('id') id: string,
    @Body() dto: ReplaceOrdenLineasDto,
  ) {
    return this.tallerService.reemplazarLineas(organizationId, id, dto);
  }

  @Post('ordenes/:id/fotos')
  @ApiOperation({ summary: 'Subir foto del vehículo (máx. 12)' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_FOTO_BYTES },
    }),
  )
  subirFoto(
    @CurrentOrg() organizationId: string,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('etiqueta') etiqueta?: string,
  ) {
    return this.tallerService.subirFoto(organizationId, id, file, etiqueta);
  }

  @Get('ordenes/:ordenId/fotos/:fotoId/archivo')
  @ApiOperation({ summary: 'Descargar imagen de la ficha' })
  fotoArchivo(
    @CurrentOrg() organizationId: string,
    @Param('ordenId') ordenId: string,
    @Param('fotoId') fotoId: string,
  ) {
    return this.tallerService.streamFotoArchivo(
      organizationId,
      ordenId,
      fotoId,
    );
  }

  @Delete('ordenes/:ordenId/fotos/:fotoId')
  @ApiOperation({ summary: 'Eliminar foto de la ficha' })
  eliminarFoto(
    @CurrentOrg() organizationId: string,
    @Param('ordenId') ordenId: string,
    @Param('fotoId') fotoId: string,
  ) {
    return this.tallerService.eliminarFoto(organizationId, ordenId, fotoId);
  }
}
