import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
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
import { ClientesService } from './clientes.service';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { UpdateClienteDto } from './dto/update-cliente.dto';

@ApiTags('Clientes / Receptores')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('clientes')
export class ClientesController {
  constructor(private readonly clientesService: ClientesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar clientes / receptores de la organización' })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Buscar por nombre, documento o NRC',
  })
  @ApiResponse({ status: 200, description: 'Lista de clientes' })
  findAll(
    @CurrentOrg() organizationId: string,
    @Query('search') search?: string,
  ) {
    return this.clientesService.findAll(organizationId, search);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar detalle de un cliente' })
  @ApiResponse({ status: 200, description: 'Detalle del cliente' })
  findById(@CurrentOrg() organizationId: string, @Param('id') id: string) {
    return this.clientesService.findById(organizationId, id);
  }

  @Post()
  @ApiOperation({ summary: 'Crear nuevo cliente / receptor' })
  @ApiResponse({ status: 201, description: 'Cliente creado exitosamente' })
  create(@CurrentOrg() organizationId: string, @Body() dto: CreateClienteDto) {
    return this.clientesService.create(organizationId, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Actualizar datos de un cliente' })
  @ApiResponse({ status: 200, description: 'Cliente actualizado' })
  update(
    @CurrentOrg() organizationId: string,
    @Param('id') id: string,
    @Body() dto: UpdateClienteDto,
  ) {
    return this.clientesService.update(organizationId, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar cliente' })
  @ApiResponse({ status: 200, description: 'Cliente eliminado' })
  remove(@CurrentOrg() organizationId: string, @Param('id') id: string) {
    return this.clientesService.remove(organizationId, id);
  }
}
