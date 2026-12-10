import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CryptoService } from '../../core/crypto/crypto.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { MhCredentialsDto } from './dto/mh-credentials.dto';
import { UpdateEmisorDto } from './dto/update-emisor.dto';
import { UploadCertificateDto } from './dto/upload-certificate.dto';

@Injectable()
export class EmisorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cryptoService: CryptoService,
  ) { }

  async getEmisor(organizationId: string) {
    const emisor = await this.prisma.emisor.findUnique({
      where: { organizationId },
    });

    if (!emisor) {
      return null;
    }

    return {
      id: emisor.id,
      organizationId: emisor.organizationId,
      nit: emisor.nit,
      nrc: emisor.nrc,
      nombre: emisor.nombre,
      nombreComercial: emisor.nombreComercial,
      telefono: emisor.telefono,
      correo: emisor.correo,
      codActividad: emisor.codActividad,
      descActividad: emisor.descActividad,
      tipoEstablecimiento: emisor.tipoEstablecimiento,
      ambiente: emisor.ambiente,
      direccionDepartamento: emisor.direccionDepartamento,
      direccionMunicipio: emisor.direccionMunicipio,
      direccionDistrito: emisor.direccionDistrito || '01',
      direccionComplemento: emisor.direccionComplemento,
      direccion: {
        departamento: emisor.direccionDepartamento,
        municipio: emisor.direccionMunicipio,
        distrito: emisor.direccionDistrito || '01',
        complemento: emisor.direccionComplemento,
      },
      mhUser: emisor.mhUser || null,
      mhPassword: emisor.mhPasswordEncrypted ? '********' : null,
      hasMhCredentials: Boolean(emisor.mhUser && emisor.mhPasswordEncrypted),
      mhCredentialsSet: Boolean(emisor.mhUser && emisor.mhPasswordEncrypted),
      certificateUploaded: emisor.certificateUploaded,
      createdAt: emisor.createdAt,
      updatedAt: emisor.updatedAt,
    };
  }

  async upsertEmisor(organizationId: string, dto: UpdateEmisorDto) {
    const depto = (
      dto.direccion?.departamento ||
      dto.direccionDepartamento ||
      '06'
    ).trim();
    const muni = (
      dto.direccion?.municipio ||
      dto.direccionMunicipio ||
      '14'
    ).trim();
    const dist = (
      dto.direccion?.distrito ||
      dto.direccionDistrito ||
      '01'
    ).trim();
    const comp = (
      dto.direccion?.complemento ||
      dto.direccionComplemento ||
      'San Salvador'
    ).trim();

    const nextAmbiente = dto.ambiente || '00';
    const existing = await this.prisma.emisor.findUnique({
      where: { organizationId },
      select: { ambiente: true },
    });
    const ambienteChanged =
      Boolean(existing) && existing?.ambiente !== nextAmbiente;

    await this.prisma.emisor.upsert({
      where: { organizationId },
      create: {
        organizationId,
        nit: dto.nit.trim(),
        nrc: dto.nrc.trim(),
        nombre: dto.nombre.trim(),
        nombreComercial: dto.nombreComercial?.trim(),
        telefono: dto.telefono.trim(),
        correo: dto.correo.toLowerCase().trim(),
        codActividad: dto.codActividad.trim(),
        descActividad: dto.descActividad.trim(),
        tipoEstablecimiento: dto.tipoEstablecimiento || '01',
        ambiente: nextAmbiente,
        direccionDepartamento: depto,
        direccionMunicipio: muni,
        direccionDistrito: dist,
        direccionComplemento: comp,
      },
      update: {
        nit: dto.nit.trim(),
        nrc: dto.nrc.trim(),
        nombre: dto.nombre.trim(),
        nombreComercial: dto.nombreComercial?.trim(),
        telefono: dto.telefono.trim(),
        correo: dto.correo.toLowerCase().trim(),
        codActividad: dto.codActividad.trim(),
        descActividad: dto.descActividad.trim(),
        tipoEstablecimiento: dto.tipoEstablecimiento || '01',
        ambiente: nextAmbiente,
        direccionDepartamento: depto,
        direccionMunicipio: muni,
        direccionDistrito: dist,
        direccionComplemento: comp,
        ...(ambienteChanged
          ? { mhTokenEncrypted: null, mhTokenExpiresAt: null }
          : {}),
      },
    });

    return this.getEmisor(organizationId);
  }

  async updateMhCredentials(organizationId: string, dto: MhCredentialsDto) {
    const emisor = await this.prisma.emisor.findUnique({
      where: { organizationId },
    });

    if (!emisor) {
      throw new NotFoundException(
        'Primero debe registrar los datos generales del emisor antes de configurar credenciales MH.',
      );
    }

    const encryptedPassword = this.cryptoService.encrypt(dto.mhPassword);

    await this.prisma.emisor.update({
      where: { organizationId },
      data: {
        mhUser: dto.mhUser.trim(),
        mhPasswordEncrypted: encryptedPassword,
        mhTokenEncrypted: null,
        mhTokenExpiresAt: null,
      },
    });

    return {
      success: true,
      message:
        'Credenciales de Ministerio de Hacienda guardadas y cifradas exitosamente.',
      hasMhCredentials: true,
    };
  }

  async uploadCertificate(organizationId: string, dto: UploadCertificateDto) {
    const emisor = await this.prisma.emisor.findUnique({
      where: { organizationId },
    });

    if (!emisor) {
      throw new NotFoundException(
        'Primero debe registrar los datos generales del emisor antes de subir el certificado.',
      );
    }

    const rawB64 = dto.certificateP12Base64 || dto.certificate || '';
    const rawPassword = dto.certificatePassword || dto.password || '';

    // Limpieza robusta de prefijo data URL y espacios en blanco
    const cleanBase64 = rawB64
      .replace(/^data:[^;]+;base64,/, '')
      .replace(/\s+/g, '');
    if (!cleanBase64 || cleanBase64.length < 50) {
      throw new BadRequestException(
        'El archivo .p12 en base64 no es válido o está vacío.',
      );
    }
    if (!rawPassword) {
      throw new BadRequestException(
        'La contraseña del certificado .p12 es requerida.',
      );
    }

    const encryptedP12 = this.cryptoService.encrypt(cleanBase64);
    const encryptedPassword = this.cryptoService.encrypt(rawPassword);

    await this.prisma.emisor.update({
      where: { organizationId },
      data: {
        certificateP12Base64Encrypted: encryptedP12,
        certificatePasswordEncrypted: encryptedPassword,
        certificateUploaded: true,
      },
    });

    return {
      success: true,
      message:
        'Certificado digital .p12 almacenado y cifrado con AES-256-GCM correctamente.',
      certificateUploaded: true,
    };
  }

  /**
   * Método de uso interno en backend para firma digital (Fase 4) y autenticación MH (Fase 5)
   */
  async getDecryptedFiscalData(organizationId: string) {
    const emisor = await this.prisma.emisor.findUnique({
      where: { organizationId },
    });

    if (!emisor) {
      throw new NotFoundException('Emisor no configurado');
    }

    const mhPassword = emisor.mhPasswordEncrypted
      ? this.cryptoService.decrypt(emisor.mhPasswordEncrypted)
      : null;

    const certificateP12Base64 = emisor.certificateP12Base64Encrypted
      ? this.cryptoService.decrypt(emisor.certificateP12Base64Encrypted)
      : null;

    const certificatePassword = emisor.certificatePasswordEncrypted
      ? this.cryptoService.decrypt(emisor.certificatePasswordEncrypted)
      : null;

    return {
      ...emisor,
      mhPassword,
      certificateP12Base64,
      certificatePassword,
    };
  }
}
