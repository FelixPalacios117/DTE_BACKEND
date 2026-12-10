import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { EmisorService } from '../emisor/emisor.service';
import { DteBuilderService } from '../dtes/dte-builder.service';
import { Dte01FacturaJson } from '../dtes/interfaces/dte-01-factura.interface';
import { throwDteValidationException } from '../dtes/utils/dte-validation.exception';
import { signDteJws, verifyDteJws } from './jws-signer.util';
import { extractKeysFromP12 } from './p12-extractor.util';

@Injectable()
export class FirmaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emisorService: EmisorService,
    private readonly dteBuilderService: DteBuilderService,
  ) {}

  /**
   * Firma digitalmente un DTE en estado BORRADOR usando el certificado .p12 del emisor
   * Genera token JWS Compact Serialization con algoritmo RS512 según normativa MH
   */
  async firmarDte(organizationId: string, dteIdOrCode: string) {
    const dte = await this.prisma.dte.findFirst({
      where: {
        organizationId,
        OR: [
          { id: dteIdOrCode },
          { codigoGeneracion: dteIdOrCode },
          { numeroControl: dteIdOrCode },
        ],
      },
    });

    if (!dte) {
      throw new NotFoundException(
        `Comprobante con identificador '${dteIdOrCode}' no encontrado`,
      );
    }

    if (dte.estado !== 'BORRADOR') {
      throw new BadRequestException(
        `Solo es posible firmar documentos en estado BORRADOR. El estado actual es '${dte.estado}'.`,
      );
    }

    if (!dte.jsonBody) {
      throw new BadRequestException(
        'El comprobante no tiene una estructura JSON válida para firmar.',
      );
    }

    const jsonBody = dte.jsonBody as unknown as Dte01FacturaJson;
    const tipoDte =
      jsonBody.identificacion?.tipoDte || dte.tipoDte || '01';
    const schemaVersion = jsonBody.identificacion?.version ?? dte.schemaVersion;

    const validation =
      tipoDte === '03'
        ? this.dteBuilderService.validateCcf03Json(jsonBody)
        : tipoDte === '05'
          ? this.dteBuilderService.validateNc05Json(jsonBody)
          : this.dteBuilderService.validateFactura01Json(jsonBody);
    if (!validation.valid) {
      throwDteValidationException(validation);
    }

    if (tipoDte === '01' && schemaVersion !== 2) {
      throw new BadRequestException(
        'Normativa 2.0: la factura electrónica debe tener identificacion.version = 2 antes de firmar.',
      );
    }
    if ((tipoDte === '03' || tipoDte === '05') && schemaVersion !== 4) {
      throw new BadRequestException(
        `Normativa 2.0: el comprobante ${tipoDte} debe tener identificacion.version = 4 antes de firmar.`,
      );
    }

    // 1. Obtener certificado del emisor
    const fiscal =
      await this.emisorService.getDecryptedFiscalData(organizationId);

    // 2. Extraer clave privada RSA
    const p12Base64 = fiscal.certificateP12Base64 || '';
    const p12Password = fiscal.certificatePassword || '';

    const keys = extractKeysFromP12(p12Base64, p12Password);

    const mhTransmissionEnabled =
      process.env.MH_TRANSMISSION_ENABLED === 'true';
    const allowMockSigning = process.env.ALLOW_MOCK_SIGNING === 'true';

    if (
      keys.isFallbackMock &&
      (process.env.NODE_ENV === 'production' ||
        fiscal.ambiente === '01' ||
        (mhTransmissionEnabled && !allowMockSigning))
    ) {
      throw new BadRequestException(
        'No se puede firmar sin un certificado .p12 válido del Ministerio de Hacienda.',
      );
    }

    // 3. Generar JWS Compact con RS512
    const jws = signDteJws(dte.jsonBody as any, {
      privateKeyPem: keys.privateKeyPem,
      alg: 'RS512',
    });

    // 4. Actualizar DTE en base de datos
    const respPrev = (dte.respuestaMh as Record<string, unknown>) || {};
    const integracionPrev = (respPrev._integracion as Record<string, unknown>) || {};

    const updated = await this.prisma.dte.update({
      where: { id: dte.id },
      data: {
        estado: 'FIRMADO',
        jsonFirmado: jws as any,
        respuestaMh: {
          ...respPrev,
          _integracion: {
            ...integracionPrev,
            firmaSimulada: Boolean(keys.isFallbackMock),
          },
        },
      },
    });

    const json = updated.jsonBody as any;

    return {
      id: updated.id,
      codigoGeneracion: updated.codigoGeneracion,
      numeroControl: updated.numeroControl || '',
      tipoDte: updated.tipoDte,
      version: json?.identificacion?.version || updated.schemaVersion || 2,
      schemaVersion: updated.schemaVersion || 2,
      ambiente: json?.identificacion?.ambiente || '00',
      fecEmi:
        json?.identificacion?.fecEmi ||
        updated.createdAt.toISOString().slice(0, 10),
      horEmi:
        json?.identificacion?.horEmi ||
        updated.createdAt.toISOString().slice(11, 19),
      estado: updated.estado,
      firmaJws: jws,
      receptor: json?.receptor || { nombre: 'CONSUMIDOR FINAL' },
      items: (json?.cuerpoDocumento || []).map((it: any) => ({
        ...it,
        subtotal:
          it.subtotal !== undefined
            ? it.subtotal
            : Number(
                (
                  (it.ventaGravada || 0) +
                  (it.ventaExenta || 0) +
                  (it.ventaNoSuj || 0)
                ).toFixed(2),
              ),
      })),
      resumen: json?.resumen
        ? {
            ...json.resumen,
            iva13:
              json.resumen.iva13 ??
              json.resumen.totalIva ??
              (Array.isArray(json.resumen.tributos)
                ? (json.resumen.tributos.find((t: any) => t?.codigo === '20')
                    ?.valor ?? 0)
                : 0),
            condicionOperacion: String(json.resumen.condicionOperacion ?? '1'),
            formaPago: json.resumen.pagos?.[0]?.codigo || '01',
          }
        : {
            condicionOperacion: '1',
            formaPago: '01',
            totalPagar: 0,
            iva13: 0,
            totalIva: 0,
          },
      selloRecibido: updated.selloRecibido || null,
      totalPagar: json?.resumen?.totalPagar || 0,
      totalLetras: json?.resumen?.totalLetras || null,
      receptorNombre: json?.receptor?.nombre || 'CONSUMIDOR FINAL',
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
      isMockKey: keys.isFallbackMock,
    };
  }

  /**
   * Consultar el JWS firmado de un comprobante
   */
  async obtenerFirmaJws(organizationId: string, dteIdOrCode: string) {
    const dte = await this.prisma.dte.findFirst({
      where: {
        organizationId,
        OR: [
          { id: dteIdOrCode },
          { codigoGeneracion: dteIdOrCode },
          { numeroControl: dteIdOrCode },
        ],
      },
    });

    if (!dte) {
      throw new NotFoundException(
        `Comprobante con identificador '${dteIdOrCode}' no encontrado`,
      );
    }

    if (!dte.jsonFirmado) {
      throw new BadRequestException(
        'El comprobante aún no ha sido firmado digitalmente.',
      );
    }

    return {
      id: dte.id,
      codigoGeneracion: dte.codigoGeneracion,
      numeroControl: dte.numeroControl,
      estado: dte.estado,
      firmaJws: dte.jsonFirmado,
    };
  }
}
