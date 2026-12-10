import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Put,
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
import { MhCredentialsDto } from './dto/mh-credentials.dto';
import { UpdateEmisorDto } from './dto/update-emisor.dto';
import { UploadCertificateDto } from './dto/upload-certificate.dto';
import { EmisorService } from './emisor.service';

@ApiTags('Emisor Fiscal')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('emisor')
export class EmisorController {
  constructor(private readonly emisorService: EmisorService) {}

  @Get()
  @ApiOperation({
    summary: 'Consultar perfil fiscal del emisor de la organización',
  })
  @ApiResponse({
    status: 200,
    description: 'Datos del emisor (secretos enmascarados)',
  })
  async getEmisor(@CurrentOrg() organizationId: string) {
    return this.emisorService.getEmisor(organizationId);
  }

  @Put()
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary:
      'Registrar o actualizar datos fiscales del emisor (Solo Administrador)',
  })
  @ApiResponse({ status: 200, description: 'Emisor actualizado correctamente' })
  async upsertEmisor(
    @CurrentOrg() organizationId: string,
    @Body() dto: UpdateEmisorDto,
  ) {
    return this.emisorService.upsertEmisor(organizationId, dto);
  }

  @Post('mh-credentials')
  @Put('mh-credentials')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Guardar credenciales de la API de Hacienda cifradas con AES-256 (Solo Administrador)',
  })
  @ApiResponse({
    status: 200,
    description: 'Credenciales cifradas y guardadas',
  })
  async updateMhCredentials(
    @CurrentOrg() organizationId: string,
    @Body() dto: MhCredentialsDto,
  ) {
    return this.emisorService.updateMhCredentials(organizationId, dto);
  }

  @Post('certificate')
  @Put('certificate')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Subir y cifrar certificado de firma digital .p12 (Solo Administrador)',
  })
  @ApiResponse({
    status: 200,
    description: 'Certificado .p12 cifrado y guardado',
  })
  async uploadCertificate(
    @CurrentOrg() organizationId: string,
    @Body() dto: UploadCertificateDto,
  ) {
    return this.emisorService.uploadCertificate(organizationId, dto);
  }
}
