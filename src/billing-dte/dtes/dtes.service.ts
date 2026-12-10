import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../core/prisma/prisma.service';
import { CorrelativosService } from '../correlativos/correlativos.service';
import { MhConsultaService } from '../mh/mh-consulta.service';
import { MhRecepcionService } from '../mh/mh-recepcion.service';
import { DteBuilderService } from './dte-builder.service';
import { CreateDteBorradorDto } from './dto/create-dte-borrador.dto';
import { Dte01FacturaJson } from './interfaces/dte-01-factura.interface';
import { throwDteValidationException } from './utils/dte-validation.exception';

@Injectable()
export class DtesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly correlativosService: CorrelativosService,
    private readonly dteBuilderService: DteBuilderService,
    private readonly mhRecepcionService: MhRecepcionService,
    private readonly mhConsultaService: MhConsultaService,
  ) {}

  /**
   * Resuelve relaciones con la base de datos (cliente y productos registrados)
   */
  private async resolveReceptorAndItems(
    organizationId: string,
    dto: CreateDteBorradorDto,
  ): Promise<CreateDteBorradorDto> {
    const receptorInput = { ...dto.receptor };
    if (receptorInput.clienteId) {
      const cliente = await this.prisma.cliente.findFirst({
        where: { id: receptorInput.clienteId, organizationId },
      });
      if (cliente) {
        receptorInput.nombre = cliente.nombre;
        receptorInput.nombreComercial = cliente.nombreComercial || undefined;
        receptorInput.tipoDocumento = cliente.tipoDocumento;
        receptorInput.numDocumento = cliente.numDocumento;
        receptorInput.nrc = cliente.nrc || undefined;
        receptorInput.telefono = cliente.telefono || undefined;
        receptorInput.correo = cliente.correo || undefined;
        receptorInput.codActividad = cliente.codActividad || undefined;
        receptorInput.descActividad = cliente.descActividad || undefined;
        receptorInput.direccionDepartamento =
          cliente.direccionDepartamento || undefined;
        receptorInput.direccionMunicipio =
          cliente.direccionMunicipio || undefined;
        receptorInput.direccionDistrito =
          cliente.direccionDistrito || undefined;
        receptorInput.direccionComplemento =
          cliente.direccionComplemento || undefined;
        if (
          cliente.direccionDepartamento ||
          cliente.direccionMunicipio ||
          cliente.direccionComplemento
        ) {
          receptorInput.direccion = {
            departamento: cliente.direccionDepartamento || '06',
            municipio: cliente.direccionMunicipio || '14',
            distrito: cliente.direccionDistrito || '01',
            complemento: cliente.direccionComplemento || '',
          };
        }
      }
    }

    const resolvedItems = await Promise.all(
      dto.items.map(async (item, idx) => {
        if (item.productoId) {
          const prod = await this.prisma.producto.findFirst({
            where: { id: item.productoId, organizationId },
          });
          if (!prod) {
            throw new NotFoundException(
              `Producto con ID '${item.productoId}' no encontrado.`,
            );
          }
          return {
            ...item,
            codigo: item.codigo || prod.codigo || undefined,
            descripcion: item.descripcion || prod.descripcion,
            precioUni:
              item.precioUni !== undefined
                ? item.precioUni
                : Number(prod.precioUni),
            uniMedida: item.uniMedida ?? prod.uniMedida,
            tipoItem: item.tipoItem ?? prod.tipoItem,
            tributos:
              item.tributos && item.tributos.length > 0
                ? item.tributos
                : prod.tributos,
          };
        }

        if (!item.descripcion || item.descripcion.trim() === '') {
          throw new BadRequestException(
            `El ítem #${idx + 1} requiere una descripción.`,
          );
        }
        if (
          item.precioUni === undefined ||
          item.precioUni === null ||
          item.precioUni <= 0
        ) {
          throw new BadRequestException(
            `El ítem #${idx + 1} requiere un precio unitario mayor a 0.`,
          );
        }

        return item;
      }),
    );

    return {
      ...dto,
      receptor: receptorInput,
      items: resolvedItems,
    };
  }

  private async ajustarExistenciasPorDte(
    organizationId: string,
    jsonOriginal: any,
    factor: -1 | 1,
  ) {
    const items = Array.isArray(jsonOriginal?.cuerpoDocumento)
      ? jsonOriginal.cuerpoDocumento
      : [];

    for (const item of items) {
      const codigo =
        typeof item?.codigo === 'string' ? item.codigo.trim().toUpperCase() : '';
      const cantidad = Number(item?.cantidad || 0);
      if (!codigo || !Number.isFinite(cantidad) || cantidad <= 0) continue;

      const prod = await this.prisma.producto.findFirst({
        where: {
          organizationId,
          codigo,
          controlaStock: true,
        },
      });
      if (!prod) continue;

      const actual = Number(prod.existencia ?? 0);
      const next = Math.max(0, actual + factor * cantidad);
      await this.prisma.producto.update({
        where: { id: prod.id },
        data: { existencia: next },
      });
    }
  }

  private extractIva13(resumen: any): number {
    if (!resumen) return 0;
    if (resumen.iva13 !== undefined && resumen.iva13 !== null) {
      return Number(resumen.iva13);
    }
    if (resumen.totalIva !== undefined && resumen.totalIva !== null) {
      return Number(resumen.totalIva);
    }
    if (Array.isArray(resumen.tributos)) {
      const ivaTrib = resumen.tributos.find((t: any) => t?.codigo === '20');
      if (ivaTrib?.valor !== undefined) return Number(ivaTrib.valor);
    }
    return 0;
  }

  /**
   * Garantiza que cada línea devuelta incluya su subtotal numérico
   */
  private mapItemsWithSubtotal(cuerpoDocumento?: any[]) {
    if (!cuerpoDocumento || !Array.isArray(cuerpoDocumento)) return [];
    return cuerpoDocumento.map((it) => ({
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
    }));
  }

  /**
   * Crear y persistir un nuevo DTE en estado BORRADOR
   */
  async crearBorrador(
    organizationId: string,
    userId: string,
    dto: CreateDteBorradorDto,
  ) {
    const emisor = await this.prisma.emisor.findUnique({
      where: { organizationId },
    });

    if (!emisor) {
      throw new BadRequestException(
        'Debe configurar el perfil del emisor antes de generar comprobantes electrónicos.',
      );
    }

    // 1. Resolver datos del receptor e ítems desde base de datos si aplica
    const mergedDto = await this.resolveReceptorAndItems(organizationId, dto);

    // 3. Asignación atómica del correlativo en PostgreSQL
    const tipoDte = dto.tipoDte || '01';
    const establecimiento = dto.establecimiento || '0001';
    const puntoVenta = dto.puntoVenta || '0001';

    const { numeroControl } =
      await this.correlativosService.incrementarCorrelativo(
        organizationId,
        tipoDte,
        establecimiento,
        puntoVenta,
      );

    // 4. Construcción del JSON oficial (01 v2, 03 CCF v4 o 05 NC v4)
    const dteJson =
      tipoDte === '03'
        ? this.dteBuilderService.buildCcf03Json({
            dto: mergedDto,
            emisor,
            numeroControl,
          })
        : tipoDte === '05'
          ? this.dteBuilderService.buildNc05Json({
              dto: mergedDto,
              emisor,
              numeroControl,
            })
          : this.dteBuilderService.buildFactura01Json({
              dto: mergedDto,
              emisor,
              numeroControl,
            });

    // 5. Validación del JSON según reglas del MH
    const validation =
      tipoDte === '03'
        ? this.dteBuilderService.validateCcf03Json(dteJson)
        : tipoDte === '05'
          ? this.dteBuilderService.validateNc05Json(dteJson)
          : this.dteBuilderService.validateFactura01Json(dteJson);
    if (!validation.valid) {
      throwDteValidationException(validation);
    }

    // 6. Persistir en la tabla dtes
    const dte = await this.prisma.dte.create({
      data: {
        organizationId,
        tipoDte,
        schemaVersion: dteJson.identificacion.version || 2,
        codigoGeneracion: dteJson.identificacion.codigoGeneracion,
        numeroControl,
        estado: 'BORRADOR',
        jsonBody: dteJson as any,
        creadoPor: userId,
      },
    });

    return {
      id: dte.id,
      codigoGeneracion: dte.codigoGeneracion,
      numeroControl: dte.numeroControl,
      tipoDte: dte.tipoDte,
      version: dteJson.identificacion.version || 2,
      schemaVersion: dte.schemaVersion || 2,
      ambiente: dteJson.identificacion.ambiente,
      fecEmi: dteJson.identificacion.fecEmi,
      horEmi: dteJson.identificacion.horEmi,
      estado: dte.estado,
      receptor: dteJson.receptor,
      items: this.mapItemsWithSubtotal(dteJson.cuerpoDocumento),
      resumen: dteJson.resumen,
      totalPagar: dteJson.resumen.totalPagar,
      totalLetras: dteJson.resumen.totalLetras,
      receptorNombre: dteJson.receptor.nombre,
      createdAt: dte.createdAt.toISOString(),
      updatedAt: dte.updatedAt.toISOString(),
      jsonBody: dte.jsonBody,
    };
  }

  /**
   * Listar DTEs de la organización con filtros
   */
  async listar(
    organizationId: string,
    filters?: {
      estado?: string;
      tipoDte?: string;
      search?: string;
      limit?: number;
      offset?: number;
    },
  ) {
    const where: any = { organizationId };

    if (filters?.estado && filters.estado !== 'TODOS') {
      if (filters.estado === 'TRANSMITIDO') {
        where.estado = { in: ['TRANSMITIDO', 'PROCESADO', 'OBSERVADO'] };
      } else {
        where.estado = filters.estado;
      }
    }
    if (filters?.tipoDte) {
      where.tipoDte = filters.tipoDte;
    }

    const searchTerm = filters?.search?.trim();
    // La búsqueda por nombre vive dentro de jsonBody. Si se corta a 100
    // antes de filtrar, los comprobantes más antiguos nunca aparecen.
    const items = await this.prisma.dte.findMany({
      where: searchTerm
        ? {
            ...where,
            OR: [
              { numeroControl: { contains: searchTerm, mode: 'insensitive' } },
              {
                codigoGeneracion: { contains: searchTerm, mode: 'insensitive' },
              },
            ],
          }
        : where,
      orderBy: { createdAt: 'desc' },
      take: searchTerm ? 500 : (filters?.limit ?? 100),
      skip: searchTerm ? 0 : (filters?.offset ?? 0),
    });

    let searchable = items;
    if (searchTerm) {
      const recent = await this.prisma.dte.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 500,
      });
      const byId = new Map(items.map((d) => [d.id, d]));
      for (const row of recent) byId.set(row.id, row);
      searchable = [...byId.values()].sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
      );
    }

    const mapped = searchable.map((d) => {
      const json = d.jsonBody as unknown as Dte01FacturaJson;
      const emitido = this.fechaElSalvador(d.createdAt);
      return {
        id: d.id,
        codigoGeneracion: d.codigoGeneracion,
        numeroControl: d.numeroControl || '',
        tipoDte: d.tipoDte,
        version: json?.identificacion?.version || d.schemaVersion || 2,
        schemaVersion: d.schemaVersion || 2,
        ambiente: (json?.identificacion?.ambiente as any) || '00',
        fecEmi: json?.identificacion?.fecEmi || emitido.fecEmi,
        horEmi: json?.identificacion?.horEmi || emitido.horEmi,
        estado: d.estado,
        firmaJws: (d.jsonFirmado as string) || undefined,
        receptor: json?.receptor || { nombre: 'CONSUMIDOR FINAL' },
        items: this.mapItemsWithSubtotal(json?.cuerpoDocumento),
        resumen: json?.resumen
          ? {
              ...json.resumen,
              iva13: this.extractIva13(json.resumen),
              condicionOperacion: String(
                json.resumen.condicionOperacion ?? '1',
              ),
              formaPago: json.resumen.pagos?.[0]?.codigo || '01',
            }
          : {
              totalGravada: 0,
              totalPagar: 0,
              totalIva: 0,
              iva13: 0,
              condicionOperacion: '1',
              formaPago: '01',
            },
        selloRecibido: d.selloRecibido || null,
        totalPagar: json?.resumen?.totalPagar || 0,
        totalLetras: json?.resumen?.totalLetras || null,
        receptorNombre: json?.receptor?.nombre || 'CONSUMIDOR FINAL',
        respuestaMh: d.respuestaMh || null,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString(),
        jsonBody: d.jsonBody,
      };
    });

    if (filters?.search?.trim()) {
      const term = filters.search.trim().toLowerCase();
      return mapped.filter(
        (d) =>
          (d.numeroControl && d.numeroControl.toLowerCase().includes(term)) ||
          (d.codigoGeneracion &&
            d.codigoGeneracion.toLowerCase().includes(term)) ||
          (d.receptor?.nombre &&
            d.receptor.nombre.toLowerCase().includes(term)) ||
          ((d.receptor as any)?.nombreComercial &&
            (d.receptor as any).nombreComercial.toLowerCase().includes(term)) ||
          (d.receptor?.numDocumento &&
            d.receptor.numDocumento.toLowerCase().includes(term)) ||
          (() => {
            const rec = d.receptor as { nit?: string; nrc?: string } | undefined;
            if (rec?.nit?.toLowerCase().includes(term)) return true;
            if (rec?.nrc?.toLowerCase().includes(term)) return true;
            return false;
          })(),
      );
    }

    return mapped;
  }

  /**
   * Obtener detalle completo de un DTE
   */
  async obtenerPorId(organizationId: string, idOrCodigo: string) {
    const dte = await this.prisma.dte.findFirst({
      where: {
        organizationId,
        OR: [
          { id: idOrCodigo },
          { codigoGeneracion: idOrCodigo },
          { numeroControl: idOrCodigo },
        ],
      },
    });

    if (!dte) {
      throw new NotFoundException(
        `Comprobante con identificador '${idOrCodigo}' no encontrado`,
      );
    }

    const json = dte.jsonBody as unknown as Dte01FacturaJson;
    const emitido = this.fechaElSalvador(dte.createdAt);

    return {
      id: dte.id,
      codigoGeneracion: dte.codigoGeneracion,
      numeroControl: dte.numeroControl,
      tipoDte: dte.tipoDte,
      version: json?.identificacion?.version || dte.schemaVersion || 2,
      schemaVersion: dte.schemaVersion || 2,
      ambiente: json?.identificacion?.ambiente || '00',
      fecEmi: json?.identificacion?.fecEmi || emitido.fecEmi,
      horEmi: json?.identificacion?.horEmi || emitido.horEmi,
      estado: dte.estado,
      firmaJws: (dte.jsonFirmado as string) || undefined,
      receptor: json?.receptor || { nombre: 'CONSUMIDOR FINAL' },
      items: this.mapItemsWithSubtotal(json?.cuerpoDocumento),
      resumen: json?.resumen
        ? {
            ...json.resumen,
            iva13: this.extractIva13(json.resumen),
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
      selloRecibido: dte.selloRecibido || null,
      totalPagar: json?.resumen?.totalPagar || 0,
      totalLetras: json?.resumen?.totalLetras || null,
      receptorNombre: json?.receptor?.nombre || 'CONSUMIDOR FINAL',
      respuestaMh: dte.respuestaMh || null,
      createdAt: dte.createdAt.toISOString(),
      updatedAt: dte.updatedAt.toISOString(),
      jsonBody: dte.jsonBody,
    };
  }

  /**
   * Transmitir DTE firmado al Ministerio de Hacienda (o certificar recepción)
   */
  async transmitirDte(organizationId: string, idOrCodigo: string) {
    const dte = await this.prisma.dte.findFirst({
      where: {
        organizationId,
        OR: [
          { id: idOrCodigo },
          { codigoGeneracion: idOrCodigo },
          { numeroControl: idOrCodigo },
        ],
      },
    });

    if (!dte) {
      throw new NotFoundException(
        `Comprobante con identificador '${idOrCodigo}' no encontrado`,
      );
    }

    if (
      dte.estado === 'TRANSMITIDO' ||
      dte.estado === 'PROCESADO' ||
      dte.estado === 'OBSERVADO'
    ) {
      return this.obtenerPorId(organizationId, dte.id);
    }

    if (dte.estado !== 'FIRMADO' && dte.estado !== 'RECHAZADO') {
      throw new BadRequestException(
        `Solo es posible transmitir comprobantes previamente firmados. El estado actual es '${dte.estado}'.`,
      );
    }

    const prevResp = (dte.respuestaMh as Record<string, unknown>) || {};
    const prevIntegracion =
      (prevResp._integracion as Record<string, unknown>) || {};

    const mhTransmissionEnabled =
      process.env.MH_TRANSMISSION_ENABLED === 'true';

    if (mhTransmissionEnabled) {
      const isMockFirma =
        prevIntegracion.firmaSimulada === true ||
        String(dte.jsonFirmado || '').includes('.mock_signature_hash');
      if (isMockFirma) {
        throw new BadRequestException(
          'No se puede transmitir al Ministerio de Hacienda un comprobante firmado con certificado simulado. Sube un certificado .p12 válido y vuelve a firmar.',
        );
      }

      const mhResult = await this.mhRecepcionService.enviarDte(
        organizationId,
        dte,
      );

      const respuestaMh = {
        ...mhResult.raw,
        estado: mhResult.estado,
        selloRecibido: mhResult.selloRecibido ?? undefined,
        codigoGeneracion: mhResult.codigoGeneracion ?? dte.codigoGeneracion,
        fhProcesamiento: mhResult.fhProcesamiento ?? undefined,
        clasificaMsg: mhResult.clasificaMsg ?? undefined,
        codigoMsg: mhResult.codigoMsg ?? undefined,
        descripcionMsg: mhResult.descripcionMsg ?? undefined,
        observaciones: mhResult.observaciones,
        _integracion: {
          ...prevIntegracion,
          transmisionSimulada: false,
        },
      };

      await this.prisma.dte.update({
        where: { id: dte.id },
        data: {
          estado: mhResult.estado,
          selloRecibido: mhResult.selloRecibido ?? dte.selloRecibido,
          respuestaMh: respuestaMh as any,
        },
      });

      if (
        mhResult.estado === 'PROCESADO' ||
        mhResult.estado === 'OBSERVADO'
      ) {
        await this.ajustarExistenciasPorDte(
          organizationId,
          dte.jsonBody,
          -1,
        );
      }

      return this.obtenerPorId(organizationId, dte.id);
    }

    // Modo desarrollo sin MH_TRANSMISSION_ENABLED=true: genera sello local simulado
    const now = new Date();
    const { fecEmi: fecProc, horEmi: horProc } = this.fechaElSalvador(now);
    const dateStamp = `${fecProc.replace(/-/g, '')}${horProc.replace(/:/g, '')}`;
    const randomHex = crypto.randomBytes(13).toString('hex').toUpperCase();
    const selloRecibido = `${dateStamp}${randomHex}`.slice(0, 40);

    const respuestaMh = {
      version: 2, // Normativa 2.0
      ambiente: (dte.jsonBody as any)?.identificacion?.ambiente || '00',
      versionApp: 2,
      estado: 'PROCESADO',
      codigoGeneracion: dte.codigoGeneracion,
      selloRecibido,
      fhProcesamiento: `${fecProc} ${horProc}`,
      clasificaMsg: '1',
      codigoMsg: '001',
      descripcionMsg:
        'Recepción simulada en entorno de desarrollo (pendiente integración MH real).',
      observaciones: [] as string[],
      _integracion: {
        ...prevIntegracion,
        transmisionSimulada: true,
      },
    };

    await this.prisma.dte.update({
      where: { id: dte.id },
      data: {
        estado: 'PROCESADO',
        selloRecibido,
        respuestaMh,
      },
    });

    await this.ajustarExistenciasPorDte(organizationId, dte.jsonBody, -1);

    return this.obtenerPorId(organizationId, dte.id);
  }

  /**
   * Consultar estado en el MH y actualizar BD (útil tras timeout o desincronización).
   */
  async sincronizarEstadoMh(organizationId: string, idOrCodigo: string) {
    if (process.env.MH_TRANSMISSION_ENABLED !== 'true') {
      throw new BadRequestException(
        'La consulta al MH requiere MH_TRANSMISSION_ENABLED=true en el servidor API.',
      );
    }

    const dte = await this.prisma.dte.findFirst({
      where: {
        organizationId,
        OR: [
          { id: idOrCodigo },
          { codigoGeneracion: idOrCodigo },
          { numeroControl: idOrCodigo },
        ],
      },
    });

    if (!dte) {
      throw new NotFoundException(
        `Comprobante con identificador '${idOrCodigo}' no encontrado`,
      );
    }

    if (dte.estado === 'BORRADOR') {
      throw new BadRequestException(
        'Solo se puede consultar en el MH un comprobante que ya fue firmado.',
      );
    }

    const jsonBody = (dte.jsonBody as Record<string, unknown>) || {};
    const identificacion =
      (jsonBody.identificacion as Record<string, unknown>) || {};
    const ambiente = identificacion.ambiente
      ? String(identificacion.ambiente)
      : '00';

    const mhResult = await this.mhConsultaService.consultarDte(
      organizationId,
      dte.codigoGeneracion,
      ambiente,
    );

    const prevResp = (dte.respuestaMh as Record<string, unknown>) || {};
    const prevIntegracion =
      (prevResp._integracion as Record<string, unknown>) || {};

    const respuestaMh = {
      ...mhResult.raw,
      estado: mhResult.estado,
      selloRecibido: mhResult.selloRecibido ?? undefined,
      codigoGeneracion: mhResult.codigoGeneracion ?? dte.codigoGeneracion,
      fhProcesamiento: mhResult.fhProcesamiento ?? undefined,
      clasificaMsg: mhResult.clasificaMsg ?? undefined,
      codigoMsg: mhResult.codigoMsg ?? undefined,
      descripcionMsg: mhResult.descripcionMsg ?? undefined,
      observaciones: mhResult.observaciones,
      _integracion: {
        ...prevIntegracion,
        transmisionSimulada: false,
        sincronizadoDesdeConsultaMh: true,
        sincronizadoEn: new Date().toISOString(),
      },
    };

    await this.prisma.dte.update({
      where: { id: dte.id },
      data: {
        estado: mhResult.estado,
        selloRecibido: mhResult.selloRecibido ?? dte.selloRecibido,
        respuestaMh: respuestaMh as any,
      },
    });

    return this.obtenerPorId(organizationId, dte.id);
  }

  /**
   * Eliminar un borrador (solo si no ha sido firmado ni transmitido)
   */
  async eliminarBorrador(organizationId: string, id: string) {
    const dte = await this.prisma.dte.findFirst({
      where: {
        organizationId,
        OR: [{ id }, { codigoGeneracion: id }, { numeroControl: id }],
      },
    });

    if (!dte) {
      throw new NotFoundException(`Comprobante con id '${id}' no encontrado`);
    }

    if (dte.estado !== 'BORRADOR') {
      throw new BadRequestException(
        `Solo es posible eliminar documentos en estado BORRADOR. El estado actual es '${dte.estado}'.`,
      );
    }

    await this.prisma.dte.delete({ where: { id: dte.id } });

    return {
      success: true,
      message: 'Borrador de DTE eliminado correctamente.',
    };
  }

  /**
   * Invalidar o anular un DTE previamente firmado o transmitido (Evento de Invalidación MH)
   */
  async invalidarDte(
    organizationId: string,
    idOrCodigo: string,
    motivo = 'Anulación administrativa o a solicitud del cliente',
    userId?: string,
  ) {
    const dte = await this.prisma.dte.findFirst({
      where: {
        organizationId,
        OR: [
          { id: idOrCodigo },
          { codigoGeneracion: idOrCodigo },
          { numeroControl: idOrCodigo },
        ],
      },
    });

    if (!dte) {
      throw new NotFoundException(
        `Comprobante con identificador '${idOrCodigo}' no encontrado`,
      );
    }

    if (dte.estado === 'INVALIDADO') {
      throw new BadRequestException(
        'El comprobante ya se encuentra invalidado.',
      );
    }

    if (dte.estado === 'BORRADOR') {
      throw new BadRequestException(
        'Los comprobantes en estado BORRADOR deben ser eliminados, no invalidados.',
      );
    }

    const now = new Date();
    const { fecEmi: fecAnula, horEmi: horAnula } = this.fechaElSalvador(now);
    const dateStamp = `${fecAnula.replace(/-/g, '')}${horAnula.replace(/:/g, '')}`;
    const randomHex = crypto.randomBytes(13).toString('hex').toUpperCase();
    const selloInvalidacion = `${dateStamp}${randomHex}`.slice(0, 40);

    const eventoInvalidacion = {
      identificacion: { version: 3 },
      version: 3, // Normativa 2.0 (EVT-INVALIDACION-v3) — alias para clientes/UI
      tipoDte: dte.tipoDte,
      codigoGeneracion: dte.codigoGeneracion,
      numeroControl: dte.numeroControl,
      fecAnula,
      horAnula,
      motivo: motivo.trim(),
      usuarioResponsable: userId || dte.creadoPor,
      selloInvalidacion,
    };

    const respActual = (dte.respuestaMh as Record<string, any>) || {};
    const prevIntegracion = respActual._integracion || {};

    await this.prisma.dte.update({
      where: { id: dte.id },
      data: {
        estado: 'INVALIDADO',
        respuestaMh: {
          ...respActual,
          estado: 'INVALIDADO',
          eventoInvalidacion,
          _integracion: {
            ...prevIntegracion,
            invalidacionSimulada: true,
          },
        },
      },
    });

    if (
      dte.estado === 'PROCESADO' ||
      dte.estado === 'OBSERVADO' ||
      dte.estado === 'TRANSMITIDO'
    ) {
      await this.ajustarExistenciasPorDte(organizationId, dte.jsonBody, 1);
    }

    return this.obtenerPorId(organizationId, dte.id);
  }

  /** Fecha y hora de El Salvador (UTC-6, sin horario de verano). */
  private fechaElSalvador(date: Date): { fecEmi: string; horEmi: string } {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/El_Salvador',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const pick = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? '00';
    const hour = pick('hour') === '24' ? '00' : pick('hour');
    return {
      fecEmi: `${pick('year')}-${pick('month')}-${pick('day')}`,
      horEmi: `${hour}:${pick('minute')}:${pick('second')}`,
    };
  }

  /**
   * Pre-visualización y cálculo de DTE sin consumir correlativo ni persistir
   */
  async previsualizarJson(organizationId: string, dto: CreateDteBorradorDto) {
    const emisor = await this.prisma.emisor.findUnique({
      where: { organizationId },
    });

    if (!emisor) {
      throw new BadRequestException(
        'Debe configurar el perfil del emisor para previsualizar documentos.',
      );
    }

    const { numeroControlSiguiente } =
      await this.correlativosService.getSiguienteCorrelativo(
        organizationId,
        dto.tipoDte || '01',
        dto.establecimiento || '0001',
        dto.puntoVenta || '0001',
      );

    const mergedDto = await this.resolveReceptorAndItems(organizationId, dto);
    const tipoDte = dto.tipoDte || '01';

    const json =
      tipoDte === '03'
        ? this.dteBuilderService.buildCcf03Json({
            dto: mergedDto,
            emisor,
            numeroControl: numeroControlSiguiente,
          })
        : tipoDte === '05'
          ? this.dteBuilderService.buildNc05Json({
              dto: mergedDto,
              emisor,
              numeroControl: numeroControlSiguiente,
            })
          : this.dteBuilderService.buildFactura01Json({
              dto: mergedDto,
              emisor,
              numeroControl: numeroControlSiguiente,
            });

    const validation =
      tipoDte === '03'
        ? this.dteBuilderService.validateCcf03Json(json)
        : tipoDte === '05'
          ? this.dteBuilderService.validateNc05Json(json)
          : this.dteBuilderService.validateFactura01Json(json);

    return {
      valido: validation.valid,
      errores: validation.errors,
      validationErrors: validation.validationErrors,
      totalPagar: json.resumen.totalPagar,
      totalLetras: json.resumen.totalLetras,
      resumen: json.resumen,
      jsonPreview: json,
    };
  }
}
