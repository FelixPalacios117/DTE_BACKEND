import { randomUUID } from 'crypto';
import { createReadStream, existsSync } from 'fs';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { dirname, extname, join } from 'path';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { EstadoOrdenTaller, OrdenIngreso } from '@prisma/client';
import { PrismaService } from '../core/prisma/prisma.service';
import { CambiarEstadoOrdenDto } from './dto/cambiar-estado-orden.dto';
import { CreateOrdenIngresoDto } from './dto/create-orden-ingreso.dto';
import { ReplaceOrdenLineasDto } from './dto/replace-orden-lineas.dto';
import { UpdateOrdenIngresoDto } from './dto/update-orden-ingreso.dto';
import {
  FOTO_MIME_PERMITIDOS,
  MAX_FOTO_BYTES,
  MAX_FOTOS_POR_ORDEN,
  removeOrdenUploadDir,
  TALLER_UPLOAD_ROOT,
  tallerFotoAbsPath,
} from './taller-storage';

const TZ_SV = 'America/El_Salvador';
const MIN_TRABAJO_REALIZADO_LEN = 10;
const MIN_MOTIVO_CANCEL_LEN = 5;

@Injectable()
export class TallerService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly ordenDetailInclude = {
    cliente: true,
    vehiculo: true,
    lineas: {
      orderBy: { orden: 'asc' as const },
      include: {
        producto: {
          select: {
            id: true,
            codigo: true,
            nombre: true,
            descripcion: true,
            tipoItem: true,
            existencia: true,
          },
        },
      },
    },
    fotos: { orderBy: { createdAt: 'asc' as const } },
  };

  private buildOrdenAvisos(orden: {
    estado: EstadoOrdenTaller;
    firmaCliente?: string | null;
  }): string[] {
    const avisos: string[] = [];
    if (
      orden.estado === EstadoOrdenTaller.DESPACHADO &&
      !(orden.firmaCliente ?? '').trim()
    ) {
      avisos.push(
        'Despacho registrado sin firma del cliente; conviene capturarla en la ficha.',
      );
    }
    return avisos;
  }

  private mapOrdenDetail(orden: any) {
    if (!orden) return orden;
    const mapped = {
      ...orden,
      lineas: (orden.lineas ?? []).map((l: any) => ({
        ...l,
        cantidad: Number(l.cantidad),
        precioUni: Number(l.precioUni),
        descuento: Number(l.descuento ?? 0),
        producto: l.producto
          ? {
              ...l.producto,
              existencia: Number(l.producto.existencia),
              tipoItem: String(l.producto.tipoItem),
            }
          : null,
      })),
      fotos: (orden.fotos ?? []).map((f: any) => ({
        ...f,
        url: `/v1/taller/ordenes/${orden.id}/fotos/${f.id}/archivo`,
      })),
    };
    return {
      ...mapped,
      avisos: this.buildOrdenAvisos(mapped),
    };
  }

  private async revertStockConsumido(
    organizationId: string,
    ordenId: string,
  ): Promise<void> {
    const orden = await this.prisma.ordenIngreso.findFirst({
      where: { id: ordenId, organizationId },
      include: { lineas: true },
    });
    if (!orden?.stockConsumidoAt) return;

    await this.prisma.$transaction(async (tx) => {
      for (const linea of orden.lineas) {
        if (!linea.productoId) continue;
        const producto = await tx.producto.findFirst({
          where: { id: linea.productoId, organizationId },
        });
        if (!producto || producto.tipoItem !== 1) continue;
        const qty = Number(linea.cantidad);
        await tx.producto.update({
          where: { id: producto.id },
          data: { existencia: { increment: qty } },
        });
      }
      await tx.ordenIngreso.update({
        where: { id: ordenId },
        data: { stockConsumidoAt: null },
      });
    });
  }

  private async maybeConsumirStock(
    organizationId: string,
    ordenId: string,
  ): Promise<void> {
    const orden = await this.prisma.ordenIngreso.findFirst({
      where: { id: ordenId, organizationId },
      include: { lineas: true },
    });
    if (!orden || orden.stockConsumidoAt) return;
    if (
      orden.estado !== EstadoOrdenTaller.LISTO &&
      orden.estado !== EstadoOrdenTaller.DESPACHADO
    ) {
      return;
    }

    await this.prisma.$transaction(async (tx) => {
      for (const linea of orden.lineas) {
        if (!linea.productoId) continue;
        const producto = await tx.producto.findFirst({
          where: { id: linea.productoId, organizationId },
        });
        if (!producto || producto.tipoItem !== 1) continue;
        const qty = Number(linea.cantidad);
        const stock = Number(producto.existencia);
        if (qty > stock) {
          throw new BadRequestException(
            `Stock insuficiente para "${linea.descripcion}" (disponible ${stock}, necesario ${qty}).`,
          );
        }
        await tx.producto.update({
          where: { id: producto.id },
          data: { existencia: { decrement: qty } },
        });
      }
      await tx.ordenIngreso.update({
        where: { id: ordenId },
        data: { stockConsumidoAt: new Date() },
      });
    });
  }

  private normalizePlaca(placa: string): string {
    return placa.trim().toUpperCase();
  }

  private dayBoundsSv(fechaYYYYMMDD: string): { start: Date; end: Date } {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaYYYYMMDD.trim());
    if (!m) {
      throw new BadRequestException(
        'El parámetro fecha debe tener formato YYYY-MM-DD.',
      );
    }
    const start = new Date(`${fechaYYYYMMDD}T00:00:00-06:00`);
    const end = new Date(`${fechaYYYYMMDD}T23:59:59.999-06:00`);
    return { start, end };
  }

  private todaySvYYYYMMDD(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ_SV,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  private resolveFechaEntrega(
    current: OrdenIngreso,
    patch?: {
      fechaTermino?: Date | null;
      fechaPromesa?: Date | null;
    },
  ): Date | null {
    if (patch?.fechaTermino) return patch.fechaTermino;
    if (patch?.fechaPromesa) return patch.fechaPromesa;
    if (current.fechaTermino) return current.fechaTermino;
    if (current.fechaPromesa) return current.fechaPromesa;
    return null;
  }

  private ordenVisitaInstante(orden: {
    fechaIngreso?: Date | null;
    fechaCita?: Date | null;
    createdAt?: Date;
  }): number {
    const d = orden.fechaIngreso ?? orden.fechaCita ?? orden.createdAt;
    return d ? d.getTime() : 0;
  }

  private sortOrdenesPorVisitaDesc<
    T extends {
      fechaIngreso?: Date | null;
      fechaCita?: Date | null;
      createdAt?: Date;
    },
  >(ordenes: T[]): T[] {
    return [...ordenes].sort(
      (a, b) => this.ordenVisitaInstante(b) - this.ordenVisitaInstante(a),
    );
  }

  private assertCancelacion(
    estado: EstadoOrdenTaller,
    observacionesAsesor?: string | null,
  ) {
    if (estado !== EstadoOrdenTaller.CANCELADO) return;
    const motivo = (observacionesAsesor ?? '').trim();
    if (motivo.length < MIN_MOTIVO_CANCEL_LEN) {
      throw new BadRequestException(
        `Al cancelar debe indicar el motivo en observaciones del asesor (mínimo ${MIN_MOTIVO_CANCEL_LEN} caracteres).`,
      );
    }
  }

  private assertCierreOrden(
    estado: EstadoOrdenTaller,
    current: OrdenIngreso,
    opts?: {
      trabajoRealizado?: string | null;
      fechaTermino?: Date | null;
      fechaPromesa?: Date | null;
    },
  ) {
    const entrega = this.resolveFechaEntrega(current, {
      fechaTermino: opts?.fechaTermino ?? undefined,
      fechaPromesa: opts?.fechaPromesa ?? undefined,
    });

    if (estado === EstadoOrdenTaller.LISTO) {
      const trabajo = (
        opts?.trabajoRealizado ??
        current.trabajoRealizado ??
        ''
      ).trim();
      if (trabajo.length < MIN_TRABAJO_REALIZADO_LEN) {
        throw new BadRequestException(
          `Al marcar Listo debe indicar el trabajo realizado (mínimo ${MIN_TRABAJO_REALIZADO_LEN} caracteres).`,
        );
      }
      if (!entrega) {
        throw new BadRequestException(
          'Al marcar Listo debe registrar fecha y hora de entrega o término (fechaTermino o fechaPromesa).',
        );
      }
    }

    if (estado === EstadoOrdenTaller.DESPACHADO) {
      const entregaFinal =
        entrega ?? current.fechaTermino ?? current.fechaPromesa;
      if (!entregaFinal) {
        throw new BadRequestException(
          'No se puede despachar sin una fecha de término o promesa de entrega registrada.',
        );
      }
    }
  }

  private async nextNumeroOrden(organizationId: string): Promise<string> {
    const last = await this.prisma.ordenIngreso.findFirst({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      select: { numeroOrden: true },
    });
    if (!last?.numeroOrden) return 'ING-0001';
    const match = /(\d+)$/.exec(last.numeroOrden);
    const num = match ? parseInt(match[1], 10) + 1 : 1;
    return `ING-${String(num).padStart(4, '0')}`;
  }

  async listarVehiculos(organizationId: string, search?: string) {
    const where: any = { organizationId };
    if (search?.trim()) {
      const term = search.trim();
      where.OR = [
        { placa: { contains: term, mode: 'insensitive' } },
        { marca: { contains: term, mode: 'insensitive' } },
        { modelo: { contains: term, mode: 'insensitive' } },
        { color: { contains: term, mode: 'insensitive' } },
        { vin: { contains: term, mode: 'insensitive' } },
        {
          cliente: {
            nombre: { contains: term, mode: 'insensitive' },
          },
        },
      ];
    }
    const rows = await this.prisma.vehiculo.findMany({
      where,
      include: {
        cliente: {
          select: { id: true, nombre: true, telefono: true, correo: true },
        },
        _count: { select: { ordenes: true } },
        ordenes: {
          take: 8,
          select: {
            id: true,
            numeroOrden: true,
            fechaIngreso: true,
            fechaCita: true,
            createdAt: true,
            estado: true,
            kilometraje: true,
            nivelCombustible: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
    return rows.map((v) => ({
      ...v,
      ordenes: this.sortOrdenesPorVisitaDesc(v.ordenes).slice(0, 1),
    }));
  }

  async obtenerVehiculo(organizationId: string, vehiculoId: string) {
    const vehiculo = await this.prisma.vehiculo.findFirst({
      where: { id: vehiculoId, organizationId },
      include: {
        cliente: {
          select: { id: true, nombre: true, telefono: true, correo: true },
        },
        _count: { select: { ordenes: true } },
      },
    });
    if (!vehiculo) {
      throw new NotFoundException(`Vehículo '${vehiculoId}' no encontrado`);
    }
    return vehiculo;
  }

  async historialVehiculo(organizationId: string, vehiculoId: string) {
    await this.obtenerVehiculo(organizationId, vehiculoId);
    const ordenesRaw = await this.prisma.ordenIngreso.findMany({
      where: { organizationId, vehiculoId },
      select: {
        id: true,
        numeroOrden: true,
        estado: true,
        fechaIngreso: true,
        fechaCita: true,
        fechaPromesa: true,
        fechaTermino: true,
        fechaDespacho: true,
        kilometraje: true,
        trabajoSolicitado: true,
        trabajoRealizado: true,
        motivoIngreso: true,
        observacionesAsesor: true,
        asesorServicio: true,
        createdAt: true,
      },
    });
    const ordenes = this.sortOrdenesPorVisitaDesc(ordenesRaw);
    return { vehiculoId, ordenes, total: ordenes.length };
  }

  async listarVehiculosPorCliente(organizationId: string, clienteId: string) {
    return this.prisma.vehiculo.findMany({
      where: { organizationId, clienteId },
      include: {
        _count: { select: { ordenes: true } },
      },
      orderBy: { placa: 'asc' },
    });
  }

  async listarAgenda(
    organizationId: string,
    fecha?: string,
    incluirDespachados = false,
  ) {
    const day = fecha?.trim() || this.todaySvYYYYMMDD();
    const { start, end } = this.dayBoundsSv(day);

    const enRango = (field: string) => ({
      [field]: { gte: start, lte: end },
    });

    const baseWhere: any = {
      organizationId,
      OR: [
        enRango('fechaCita'),
        enRango('fechaIngreso'),
        enRango('fechaPromesa'),
        enRango('fechaTermino'),
      ],
    };

    if (!incluirDespachados) {
      baseWhere.estado = { not: EstadoOrdenTaller.DESPACHADO };
    }

    const ordenes = await this.prisma.ordenIngreso.findMany({
      where: baseWhere,
      include: {
        vehiculo: { select: { id: true, placa: true } },
      },
      orderBy: [{ fechaCita: 'asc' }, { fechaIngreso: 'asc' }],
      take: 300,
    });

    const citas = ordenes.filter(
      (o) =>
        o.estado === EstadoOrdenTaller.CITA ||
        (o.fechaCita && o.fechaCita >= start && o.fechaCita <= end),
    );
    const enTaller = ordenes.filter(
      (o) => o.estado === EstadoOrdenTaller.EN_TALLER,
    );
    const entregasProgramadas = ordenes.filter((o) => {
      if (o.estado === EstadoOrdenTaller.LISTO) return true;
      if (o.estado !== EstadoOrdenTaller.EN_TALLER) return false;
      return Boolean(o.fechaTermino || o.fechaPromesa);
    });

    return {
      fecha: day,
      timezone: TZ_SV,
      citas,
      enTaller,
      entregasProgramadas,
      todas: ordenes,
      resumen: {
        citas: citas.length,
        enTaller: enTaller.length,
        entregasProgramadas: entregasProgramadas.length,
        total: ordenes.length,
      },
    };
  }

  async listarOrdenes(
    organizationId: string,
    filters?: {
      estado?: string;
      search?: string;
      fechaDesde?: string;
      fechaHasta?: string;
    },
  ) {
    const where: any = { organizationId };
    if (filters?.estado && filters.estado !== 'TODOS') {
      where.estado = filters.estado as EstadoOrdenTaller;
    }
    if (filters?.search?.trim()) {
      const term = filters.search.trim();
      where.OR = [
        { numeroOrden: { contains: term, mode: 'insensitive' } },
        { placa: { contains: term, mode: 'insensitive' } },
        { marca: { contains: term, mode: 'insensitive' } },
        { modelo: { contains: term, mode: 'insensitive' } },
        { clienteNombre: { contains: term, mode: 'insensitive' } },
        { asesorServicio: { contains: term, mode: 'insensitive' } },
      ];
    }
    if (filters?.fechaDesde || filters?.fechaHasta) {
      const ingresoRange: { gte?: Date; lte?: Date } = {};
      const citaRange: { gte?: Date; lte?: Date } = {};
      if (filters.fechaDesde) {
        const { start } = this.dayBoundsSv(filters.fechaDesde);
        ingresoRange.gte = start;
        citaRange.gte = start;
      }
      if (filters.fechaHasta) {
        const { end } = this.dayBoundsSv(filters.fechaHasta);
        ingresoRange.lte = end;
        citaRange.lte = end;
      }
      const dateClauses: object[] = [];
      if (Object.keys(ingresoRange).length) {
        dateClauses.push({ fechaIngreso: ingresoRange });
      }
      if (Object.keys(citaRange).length) {
        dateClauses.push({ fechaCita: citaRange });
      }
      if (dateClauses.length) {
        where.AND = [...(where.AND ?? []), { OR: dateClauses }];
      }
    }

    return this.prisma.ordenIngreso.findMany({
      where,
      include: {
        cliente: { select: { id: true, nombre: true, numDocumento: true } },
        vehiculo: {
          select: { id: true, placa: true, marca: true, modelo: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async obtenerOrden(organizationId: string, id: string) {
    const orden = await this.prisma.ordenIngreso.findFirst({
      where: { id, organizationId },
      include: this.ordenDetailInclude,
    });
    if (!orden) {
      throw new NotFoundException(`Ficha de ingreso '${id}' no encontrada`);
    }
    return this.mapOrdenDetail(orden);
  }

  async crearOrden(
    organizationId: string,
    userId: string,
    dto: CreateOrdenIngresoDto,
  ) {
    const cleanPlaca = this.normalizePlaca(dto.placa);
    const numeroOrden = await this.nextNumeroOrden(organizationId);

    const vehiculo = await this.prisma.vehiculo.upsert({
      where: {
        organizationId_placa: { organizationId, placa: cleanPlaca },
      },
      create: {
        organizationId,
        clienteId: dto.clienteId || null,
        placa: cleanPlaca,
        marca: dto.marca.trim(),
        modelo: dto.modelo.trim(),
        anio: dto.anio ?? null,
        color: dto.color?.trim() || null,
        tipoCombustible: dto.tipoCombustible || 'GASOLINA',
      },
      update: {
        clienteId: dto.clienteId || undefined,
        marca: dto.marca.trim(),
        modelo: dto.modelo.trim(),
        anio: dto.anio ?? undefined,
        color: dto.color?.trim() || undefined,
        tipoCombustible: dto.tipoCombustible || undefined,
      },
    });

    const estado = dto.estado ?? EstadoOrdenTaller.EN_TALLER;
    const trabajoSolicitado =
      dto.trabajoSolicitado?.trim() || dto.motivoIngreso?.trim() || null;

    if (estado === EstadoOrdenTaller.CITA && !dto.fechaCita) {
      throw new BadRequestException(
        'Las citas deben incluir fecha y hora de cita (fechaCita).',
      );
    }

    if (
      estado === EstadoOrdenTaller.LISTO ||
      estado === EstadoOrdenTaller.DESPACHADO
    ) {
      const mockCurrent = {
        fechaTermino: dto.fechaTermino ? new Date(dto.fechaTermino) : null,
        fechaPromesa: dto.fechaPromesa ? new Date(dto.fechaPromesa) : null,
      } as OrdenIngreso;
      this.assertCierreOrden(estado, mockCurrent, {
        trabajoRealizado: dto.trabajoRealizado,
        fechaTermino: mockCurrent.fechaTermino,
        fechaPromesa: mockCurrent.fechaPromesa,
      });
    }

    const fechaIngresoResolved =
      estado === EstadoOrdenTaller.CITA
        ? dto.fechaIngreso
          ? new Date(dto.fechaIngreso)
          : null
        : dto.fechaIngreso
          ? new Date(dto.fechaIngreso)
          : new Date();

    return this.prisma.ordenIngreso
      .create({
        data: {
          organizationId,
          numeroOrden,
          estado,
          clienteId: dto.clienteId || null,
          clienteNombre: dto.clienteNombre.trim(),
          clienteTelefono: dto.clienteTelefono?.trim() || null,
          clienteCorreo: dto.clienteCorreo?.trim() || null,
          asesorServicio: dto.asesorServicio?.trim() || null,
          vehiculoId: vehiculo.id,
          marca: dto.marca.trim(),
          modelo: dto.modelo.trim(),
          anio: dto.anio ?? null,
          placa: cleanPlaca,
          kilometraje: dto.kilometraje ?? null,
          color: dto.color?.trim() || null,
          tipoCombustible: dto.tipoCombustible || 'GASOLINA',
          nivelCombustible: dto.nivelCombustible ?? 50,
          fechaCita: dto.fechaCita ? new Date(dto.fechaCita) : null,
          fechaIngreso:
            estado === EstadoOrdenTaller.CITA
              ? fechaIngresoResolved
              : (fechaIngresoResolved ?? new Date()),
          fechaPromesa: dto.fechaPromesa ? new Date(dto.fechaPromesa) : null,
          fechaTermino: dto.fechaTermino ? new Date(dto.fechaTermino) : null,
          fechaDespacho: dto.fechaDespacho
            ? new Date(dto.fechaDespacho)
            : estado === EstadoOrdenTaller.DESPACHADO
              ? new Date()
              : null,
          inspeccion: (dto.inspeccion ?? {}) as any,
          accesorios: (dto.accesorios ?? {}) as any,
          danos: (dto.danos ?? []) as any,
          observacionesAsesor: dto.observacionesAsesor?.trim() || null,
          motivoIngreso: dto.motivoIngreso?.trim() || trabajoSolicitado,
          trabajoSolicitado,
          trabajoRealizado: dto.trabajoRealizado?.trim() || null,
          facturaDteId: dto.facturaDteId || null,
          firmaCliente: dto.firmaCliente || null,
          firmaAsesor: dto.firmaAsesor || null,
          creadoPor: userId,
        },
        include: this.ordenDetailInclude,
      })
      .then((o) => this.mapOrdenDetail(o));
  }

  async actualizarOrden(
    organizationId: string,
    id: string,
    dto: UpdateOrdenIngresoDto,
  ) {
    const currentRaw = await this.prisma.ordenIngreso.findFirst({
      where: { id, organizationId },
    });
    if (!currentRaw) {
      throw new NotFoundException(`Ficha de ingreso '${id}' no encontrada`);
    }
    const current = await this.obtenerOrden(organizationId, id);
    const cleanPlaca = dto.placa
      ? this.normalizePlaca(dto.placa)
      : current.placa;

    const nextEstado = dto.estado ?? current.estado;
    const nextTrabajo =
      dto.trabajoRealizado !== undefined
        ? dto.trabajoRealizado?.trim() || null
        : current.trabajoRealizado;
    const nextFechaTermino =
      dto.fechaTermino !== undefined
        ? dto.fechaTermino
          ? new Date(dto.fechaTermino)
          : null
        : current.fechaTermino;
    const nextFechaPromesa =
      dto.fechaPromesa !== undefined
        ? dto.fechaPromesa
          ? new Date(dto.fechaPromesa)
          : null
        : current.fechaPromesa;

    if (
      nextEstado !== current.estado &&
      nextEstado === EstadoOrdenTaller.CANCELADO
    ) {
      const observacionesCancel =
        dto.observacionesAsesor !== undefined
          ? (dto.observacionesAsesor ?? '').trim()
          : (current.observacionesAsesor ?? '').trim();
      this.assertCancelacion(nextEstado, observacionesCancel);
    }

    if (
      nextEstado !== current.estado &&
      (nextEstado === EstadoOrdenTaller.LISTO ||
        nextEstado === EstadoOrdenTaller.DESPACHADO)
    ) {
      this.assertCierreOrden(nextEstado, current, {
        trabajoRealizado: nextTrabajo,
        fechaTermino: nextFechaTermino,
        fechaPromesa: nextFechaPromesa,
      });
    } else if (
      nextEstado === EstadoOrdenTaller.LISTO ||
      nextEstado === EstadoOrdenTaller.DESPACHADO
    ) {
      this.assertCierreOrden(nextEstado, current, {
        trabajoRealizado: nextTrabajo,
        fechaTermino: nextFechaTermino,
        fechaPromesa: nextFechaPromesa,
      });
    }

    let vehiculoId = current.vehiculoId;
    if (dto.placa || dto.marca || dto.modelo) {
      const vehiculo = await this.prisma.vehiculo.upsert({
        where: {
          organizationId_placa: { organizationId, placa: cleanPlaca },
        },
        create: {
          organizationId,
          clienteId: dto.clienteId ?? current.clienteId ?? null,
          placa: cleanPlaca,
          marca: (dto.marca ?? current.marca).trim(),
          modelo: (dto.modelo ?? current.modelo).trim(),
          anio: dto.anio ?? current.anio ?? null,
          color: (dto.color ?? current.color)?.trim() || null,
          tipoCombustible: dto.tipoCombustible ?? current.tipoCombustible,
        },
        update: {
          clienteId:
            dto.clienteId !== undefined ? dto.clienteId || null : undefined,
          marca: dto.marca?.trim(),
          modelo: dto.modelo?.trim(),
          anio: dto.anio,
          color: dto.color?.trim(),
          tipoCombustible: dto.tipoCombustible,
        },
      });
      vehiculoId = vehiculo.id;
    }

    const trabajoSolicitadoPatch =
      dto.trabajoSolicitado !== undefined
        ? dto.trabajoSolicitado?.trim() || null
        : dto.motivoIngreso !== undefined
          ? dto.motivoIngreso?.trim() || null
          : undefined;

    if (
      nextEstado === EstadoOrdenTaller.CANCELADO &&
      currentRaw.stockConsumidoAt
    ) {
      await this.revertStockConsumido(organizationId, current.id);
    }

    const fechaIngresoPatch =
      dto.fechaIngreso !== undefined
        ? dto.fechaIngreso
          ? new Date(dto.fechaIngreso)
          : null
        : undefined;

    const updated = await this.prisma.ordenIngreso.update({
      where: { id: current.id },
      data: {
        estado: dto.estado,
        clienteId:
          dto.clienteId !== undefined ? dto.clienteId || null : undefined,
        clienteNombre: dto.clienteNombre?.trim(),
        clienteTelefono:
          dto.clienteTelefono !== undefined
            ? dto.clienteTelefono?.trim() || null
            : undefined,
        clienteCorreo:
          dto.clienteCorreo !== undefined
            ? dto.clienteCorreo?.trim() || null
            : undefined,
        asesorServicio:
          dto.asesorServicio !== undefined
            ? dto.asesorServicio?.trim() || null
            : undefined,
        vehiculoId,
        marca: dto.marca?.trim(),
        modelo: dto.modelo?.trim(),
        anio: dto.anio,
        placa: cleanPlaca,
        kilometraje: dto.kilometraje,
        color: dto.color !== undefined ? dto.color?.trim() || null : undefined,
        tipoCombustible: dto.tipoCombustible,
        nivelCombustible: dto.nivelCombustible,
        fechaCita:
          dto.fechaCita !== undefined
            ? dto.fechaCita
              ? new Date(dto.fechaCita)
              : null
            : undefined,
        fechaIngreso: fechaIngresoPatch,
        fechaPromesa:
          dto.fechaPromesa !== undefined
            ? dto.fechaPromesa
              ? new Date(dto.fechaPromesa)
              : null
            : undefined,
        fechaTermino:
          dto.fechaTermino !== undefined
            ? dto.fechaTermino
              ? new Date(dto.fechaTermino)
              : null
            : undefined,
        fechaDespacho:
          dto.fechaDespacho !== undefined
            ? dto.fechaDespacho
              ? new Date(dto.fechaDespacho)
              : null
            : dto.estado === EstadoOrdenTaller.DESPACHADO &&
                !current.fechaDespacho
              ? new Date()
              : undefined,
        inspeccion: dto.inspeccion as any,
        accesorios: dto.accesorios as any,
        danos: dto.danos as any,
        observacionesAsesor:
          dto.observacionesAsesor !== undefined
            ? dto.observacionesAsesor?.trim() || null
            : undefined,
        motivoIngreso:
          dto.motivoIngreso !== undefined
            ? dto.motivoIngreso?.trim() || null
            : undefined,
        trabajoSolicitado: trabajoSolicitadoPatch,
        trabajoRealizado:
          dto.trabajoRealizado !== undefined
            ? dto.trabajoRealizado?.trim() || null
            : undefined,
        facturaDteId:
          dto.facturaDteId !== undefined ? dto.facturaDteId || null : undefined,
        firmaCliente: dto.firmaCliente,
        firmaAsesor: dto.firmaAsesor,
      },
      include: this.ordenDetailInclude,
    });
    if (nextEstado !== EstadoOrdenTaller.CANCELADO) {
      await this.maybeConsumirStock(organizationId, updated.id);
    }
    return this.mapOrdenDetail(updated);
  }

  async cambiarEstado(
    organizationId: string,
    id: string,
    dto: CambiarEstadoOrdenDto,
  ) {
    const currentRow = await this.prisma.ordenIngreso.findFirst({
      where: { id, organizationId },
    });
    if (!currentRow) {
      throw new NotFoundException(`Ficha de ingreso '${id}' no encontrada`);
    }
    const current = await this.obtenerOrden(organizationId, id);
    const estado = dto.estado;

    const fechaTermino = dto.fechaTermino
      ? new Date(dto.fechaTermino)
      : undefined;
    const fechaPromesa = dto.fechaPromesa
      ? new Date(dto.fechaPromesa)
      : undefined;

    const observacionesEstado =
      dto.observacionesAsesor !== undefined
        ? (dto.observacionesAsesor ?? '').trim()
        : (currentRow.observacionesAsesor ?? '').trim();

    if (estado === EstadoOrdenTaller.CANCELADO) {
      this.assertCancelacion(estado, observacionesEstado);
    }

    this.assertCierreOrden(estado, current, {
      trabajoRealizado: dto.trabajoRealizado ?? current.trabajoRealizado,
      fechaTermino: fechaTermino ?? current.fechaTermino,
      fechaPromesa: fechaPromesa ?? current.fechaPromesa,
    });

    const data: any = { estado };

    if (
      estado === EstadoOrdenTaller.EN_TALLER &&
      current.estado === EstadoOrdenTaller.CITA
    ) {
      data.fechaIngreso = new Date();
    }

    if (dto.trabajoRealizado?.trim()) {
      data.trabajoRealizado = dto.trabajoRealizado.trim();
    }
    if (fechaTermino) {
      data.fechaTermino = fechaTermino;
    } else if (fechaPromesa) {
      data.fechaPromesa = fechaPromesa;
      if (!current.fechaTermino) {
        data.fechaTermino = fechaPromesa;
      }
    }

    if (estado === EstadoOrdenTaller.DESPACHADO) {
      data.fechaDespacho = dto.fechaDespacho
        ? new Date(dto.fechaDespacho)
        : new Date();
    }

    if (dto.observacionesAsesor !== undefined) {
      data.observacionesAsesor = dto.observacionesAsesor.trim() || null;
    }

    if (estado === EstadoOrdenTaller.CANCELADO && currentRow.stockConsumidoAt) {
      await this.revertStockConsumido(organizationId, current.id);
    }

    const updated = await this.prisma.ordenIngreso.update({
      where: { id: current.id },
      data,
      include: this.ordenDetailInclude,
    });
    if (estado !== EstadoOrdenTaller.CANCELADO) {
      await this.maybeConsumirStock(organizationId, updated.id);
    }
    return this.mapOrdenDetail(updated);
  }

  async reemplazarLineas(
    organizationId: string,
    ordenId: string,
    dto: ReplaceOrdenLineasDto,
  ) {
    await this.obtenerOrden(organizationId, ordenId);
    if (dto.lineas.length > 50) {
      throw new BadRequestException('Máximo 50 líneas por ficha.');
    }

    for (const linea of dto.lineas) {
      if (!linea.descripcion?.trim()) {
        throw new BadRequestException('Cada línea debe tener descripción.');
      }
      if (linea.productoId) {
        const producto = await this.prisma.producto.findFirst({
          where: { id: linea.productoId, organizationId },
        });
        if (!producto) {
          throw new BadRequestException(
            `Producto '${linea.productoId}' no encontrado.`,
          );
        }
      }
    }

    await this.prisma.$transaction([
      this.prisma.ordenTallerLinea.deleteMany({
        where: { ordenIngresoId: ordenId },
      }),
      ...dto.lineas.map((linea, idx) =>
        this.prisma.ordenTallerLinea.create({
          data: {
            ordenIngresoId: ordenId,
            productoId: linea.productoId || null,
            descripcion: linea.descripcion.trim(),
            cantidad: linea.cantidad,
            precioUni: linea.precioUni,
            descuento: linea.descuento ?? 0,
            orden: idx,
          },
        }),
      ),
    ]);

    return this.obtenerOrden(organizationId, ordenId);
  }

  async subirFoto(
    organizationId: string,
    ordenId: string,
    file: Express.Multer.File,
    etiqueta?: string,
  ) {
    await this.obtenerOrden(organizationId, ordenId);
    if (!file?.buffer?.length) {
      throw new BadRequestException('Archivo de imagen requerido.');
    }
    if (file.size > MAX_FOTO_BYTES) {
      throw new BadRequestException('La imagen no puede superar 5 MB.');
    }
    const mime = file.mimetype?.toLowerCase() ?? '';
    if (!FOTO_MIME_PERMITIDOS.has(mime)) {
      throw new BadRequestException(
        'Formato no permitido (use JPG, PNG o WebP).',
      );
    }

    const count = await this.prisma.ordenIngresoFoto.count({
      where: { ordenIngresoId: ordenId },
    });
    if (count >= MAX_FOTOS_POR_ORDEN) {
      throw new BadRequestException(
        `Máximo ${MAX_FOTOS_POR_ORDEN} fotos por ficha.`,
      );
    }

    const ext =
      extname(file.originalname || '').toLowerCase() ||
      (mime === 'image/png'
        ? '.png'
        : mime === 'image/webp'
          ? '.webp'
          : '.jpg');
    const storageKey = [organizationId, ordenId, `${randomUUID()}${ext}`].join(
      '/',
    );
    const abs = tallerFotoAbsPath(storageKey);
    await mkdir(dirname(abs), { recursive: true });
    await writeFile(abs, file.buffer);

    await this.prisma.ordenIngresoFoto.create({
      data: {
        ordenIngresoId: ordenId,
        storageKey,
        etiqueta: etiqueta?.trim() || null,
        mimeType: mime,
        tamanoBytes: file.size,
      },
    });

    return this.obtenerOrden(organizationId, ordenId);
  }

  async eliminarFoto(organizationId: string, ordenId: string, fotoId: string) {
    const foto = await this.prisma.ordenIngresoFoto.findFirst({
      where: { id: fotoId, ordenIngresoId: ordenId },
      include: { ordenIngreso: { select: { organizationId: true } } },
    });
    if (!foto || foto.ordenIngreso.organizationId !== organizationId) {
      throw new NotFoundException('Foto no encontrada.');
    }
    const abs = tallerFotoAbsPath(foto.storageKey);
    if (existsSync(abs)) {
      await unlink(abs).catch(() => undefined);
    }
    await this.prisma.ordenIngresoFoto.delete({ where: { id: fotoId } });
    return this.obtenerOrden(organizationId, ordenId);
  }

  async streamFotoArchivo(
    organizationId: string,
    ordenId: string,
    fotoId: string,
  ): Promise<StreamableFile> {
    const foto = await this.prisma.ordenIngresoFoto.findFirst({
      where: { id: fotoId, ordenIngresoId: ordenId },
      include: { ordenIngreso: { select: { organizationId: true } } },
    });
    if (!foto || foto.ordenIngreso.organizationId !== organizationId) {
      throw new NotFoundException('Foto no encontrada.');
    }
    const abs = tallerFotoAbsPath(foto.storageKey);
    if (!existsSync(abs)) {
      throw new NotFoundException('Archivo de imagen no disponible.');
    }
    const stream = createReadStream(abs);
    return new StreamableFile(stream, { type: foto.mimeType });
  }

  async eliminarOrden(organizationId: string, id: string) {
    const current = await this.obtenerOrden(organizationId, id);
    await removeOrdenUploadDir(organizationId, current.id);
    await this.prisma.ordenIngreso.delete({ where: { id: current.id } });
    return {
      success: true,
      message: 'Ficha de ingreso eliminada correctamente',
    };
  }
}
