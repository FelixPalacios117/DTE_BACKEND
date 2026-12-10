import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../../core/auth/decorators/public.decorator';
import { CatalogsService } from './catalogs.service';

@ApiTags('Catálogos MH')
@Public()
@Controller('catalogos')
export class CatalogsController {
  constructor(private readonly catalogsService: CatalogsService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar todos los catálogos oficiales del MH disponibles',
  })
  @ApiResponse({ status: 200, description: 'Lista de catálogos' })
  listAll() {
    return this.catalogsService.listAll();
  }

  @Get('departamentos/:deptoId/municipios')
  @ApiOperation({
    summary:
      'Consultar municipios para un departamento específico (ej: 06 San Salvador)',
  })
  @ApiParam({
    name: 'deptoId',
    example: '06',
    description: 'Código de 2 dígitos del departamento',
  })
  @ApiResponse({ status: 200, description: 'Lista de municipios' })
  getMunicipios(@Param('deptoId') deptoId: string) {
    return this.catalogsService.getMunicipiosByDepartamento(deptoId);
  }

  @Get('municipios/:municipioId/distritos')
  @ApiOperation({
    summary:
      'Consultar distritos para un municipio específico según CAT-013 (Normativa 2.0)',
  })
  @ApiParam({
    name: 'municipioId',
    example: '14',
    description: 'Código del municipio',
  })
  @ApiQuery({
    name: 'departamentoId',
    required: false,
    example: '06',
    description: 'Código opcional de departamento para desambiguar',
  })
  @ApiResponse({ status: 200, description: 'Lista de distritos' })
  getDistritos(
    @Param('municipioId') municipioId: string,
    @Query('departamentoId') departamentoId?: string,
  ) {
    return this.catalogsService.getDistritosByMunicipio(
      municipioId,
      departamentoId,
    );
  }

  @Get('departamentos/:deptoId/municipios/:muniId/distritos')
  @ApiOperation({
    summary:
      'Consultar distritos filtrando por departamento y municipio (Normativa 2.0)',
  })
  @ApiParam({ name: 'deptoId', example: '06' })
  @ApiParam({ name: 'muniId', example: '14' })
  @ApiResponse({ status: 200, description: 'Lista de distritos' })
  getDistritosPorDeptoYMuni(
    @Param('deptoId') deptoId: string,
    @Param('muniId') muniId: string,
  ) {
    return this.catalogsService.getDistritosByMunicipio(muniId, deptoId);
  }

  @Get(':codigo')
  @ApiOperation({
    summary:
      'Consultar valores de un catálogo específico (ej: CAT-002, CAT-014, CAT-016)',
  })
  @ApiParam({
    name: 'codigo',
    example: 'CAT-002',
    description: 'Código oficial del catálogo MH',
  })
  @ApiResponse({ status: 200, description: 'Lista de opciones del catálogo' })
  getCatalog(@Param('codigo') codigo: string) {
    return this.catalogsService.getCatalog(codigo);
  }
}
