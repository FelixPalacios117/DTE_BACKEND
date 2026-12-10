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
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentOrg } from '../../core/auth/decorators/current-org.decorator';
import { JwtAuthGuard } from '../../core/auth/guards/jwt-auth.guard';
import { AjustarStockDto } from './dto/ajustar-stock.dto';
import { CreateProductoDto } from './dto/create-producto.dto';
import { UpdateProductoDto } from './dto/update-producto.dto';
import { ProductosService } from './productos.service';

@ApiTags('Productos y Servicios')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('productos')
export class ProductosController {
  constructor(private readonly productosService: ProductosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar productos y servicios de la organización' })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Buscar por código o descripción',
  })
  @ApiResponse({ status: 200, description: 'Lista de productos/servicios' })
  findAll(
    @CurrentOrg() organizationId: string,
    @Query('search') search?: string,
  ) {
    return this.productosService.findAll(organizationId, search);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar detalle de un producto o servicio' })
  @ApiResponse({ status: 200, description: 'Detalle del producto' })
  findById(@CurrentOrg() organizationId: string, @Param('id') id: string) {
    return this.productosService.findById(organizationId, id);
  }

  @Post()
  @ApiOperation({ summary: 'Crear nuevo producto o servicio' })
  @ApiResponse({ status: 201, description: 'Producto creado con éxito' })
  create(@CurrentOrg() organizationId: string, @Body() dto: CreateProductoDto) {
    return this.productosService.create(organizationId, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Actualizar producto o servicio' })
  @ApiResponse({ status: 200, description: 'Producto actualizado' })
  update(
    @CurrentOrg() organizationId: string,
    @Param('id') id: string,
    @Body() dto: UpdateProductoDto,
  ) {
    return this.productosService.update(organizationId, id, dto);
  }

  @Patch(':id/stock')
  @ApiOperation({ summary: 'Ajustar existencias (entrada o salida de stock)' })
  @ApiResponse({ status: 200, description: 'Stock actualizado' })
  ajustarStock(
    @CurrentOrg() organizationId: string,
    @Param('id') id: string,
    @Body() body: AjustarStockDto,
  ) {
    return this.productosService.ajustarStock(
      organizationId,
      id,
      body.cantidad,
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar producto o servicio' })
  @ApiResponse({ status: 200, description: 'Producto eliminado' })
  remove(@CurrentOrg() organizationId: string, @Param('id') id: string) {
    return this.productosService.remove(organizationId, id);
  }
}
