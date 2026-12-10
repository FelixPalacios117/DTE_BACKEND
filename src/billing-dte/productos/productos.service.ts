import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { CreateProductoDto } from './dto/create-producto.dto';
import { UpdateProductoDto } from './dto/update-producto.dto';

@Injectable()
export class ProductosService {
  constructor(private readonly prisma: PrismaService) {}

  private formatProducto(p: any) {
    if (!p) return p;
    return {
      ...p,
      precioUni:
        typeof p.precioUni === 'number' ? p.precioUni : Number(p.precioUni),
      costoCompra:
        p.costoCompra === undefined || p.costoCompra === null
          ? null
          : typeof p.costoCompra === 'number'
            ? p.costoCompra
            : Number(p.costoCompra),
      existencia:
        p.existencia === undefined || p.existencia === null
          ? 0
          : typeof p.existencia === 'number'
            ? p.existencia
            : Number(p.existencia),
      uniMedida: String(p.uniMedida),
      tipoItem: String(p.tipoItem),
      variantes: Array.isArray(p.variantes)
        ? p.variantes.map((v: any) => ({
            ...v,
            precioUni:
              typeof v.precioUni === 'number'
                ? v.precioUni
                : Number(v.precioUni),
          }))
        : [],
    };
  }

  private normalizeVariantes(variantes?: CreateProductoDto['variantes']) {
    if (!Array.isArray(variantes)) return [];
    return variantes
      .filter((v) => v && v.etiqueta?.trim())
      .map((v, idx) => ({
        etiqueta: v.etiqueta.trim(),
        marcasCompatibles: Array.isArray(v.marcasCompatibles)
          ? v.marcasCompatibles.map((m) => m.trim()).filter(Boolean)
          : [],
        modelosCompatibles: v.modelosCompatibles?.trim() || null,
        precioUni: v.precioUni,
        notas: v.notas?.trim() || null,
        orden: idx,
      }));
  }

  async findAll(organizationId: string, search?: string) {
    const where: any = { organizationId };

    if (search?.trim()) {
      const term = search.trim();
      const titleTerm =
        term.charAt(0).toUpperCase() + term.slice(1).toLowerCase();
      where.OR = [
        { codigo: { contains: term, mode: 'insensitive' } },
        { nombre: { contains: term, mode: 'insensitive' } },
        { descripcion: { contains: term, mode: 'insensitive' } },
        {
          variantes: {
            some: {
              OR: [
                { etiqueta: { contains: term, mode: 'insensitive' } },
                { modelosCompatibles: { contains: term, mode: 'insensitive' } },
                { marcasCompatibles: { has: term } },
                { marcasCompatibles: { has: titleTerm } },
              ],
            },
          },
        },
      ];
    }

    const list = await this.prisma.producto.findMany({
      where,
      include: { variantes: { orderBy: { orden: 'asc' } } },
      orderBy: { descripcion: 'asc' },
    });

    return list.map((p) => this.formatProducto(p));
  }

  async findById(organizationId: string, id: string) {
    const producto = await this.prisma.producto.findFirst({
      where: { id, organizationId },
      include: { variantes: { orderBy: { orden: 'asc' } } },
    });

    if (!producto) {
      throw new NotFoundException(`Producto con id '${id}' no encontrado`);
    }

    return this.formatProducto(producto);
  }

  async findByCodigo(organizationId: string, codigo: string) {
    const cleanCodigo = codigo.trim().toUpperCase();
    const producto = await this.prisma.producto.findUnique({
      where: {
        organizationId_codigo: {
          organizationId,
          codigo: cleanCodigo,
        },
      },
    });

    return this.formatProducto(producto);
  }

  async create(organizationId: string, dto: CreateProductoDto) {
    const cleanCodigo = dto.codigo?.trim()
      ? dto.codigo.trim().toUpperCase()
      : null;

    if (cleanCodigo) {
      const existing = await this.findByCodigo(organizationId, cleanCodigo);
      if (existing) {
        throw new ConflictException(
          `Ya existe un producto con el código '${cleanCodigo}'`,
        );
      }
    }

    const resolvedDesc = dto.descripcion?.trim() || dto.nombre?.trim() || '';
    const variantesData = this.normalizeVariantes(dto.variantes);

    const created = await this.prisma.producto.create({
      data: {
        organizationId,
        codigo: cleanCodigo,
        nombre: dto.nombre?.trim() || null,
        descripcion: resolvedDesc,
        precioUni: dto.precioUni,
        costoCompra: dto.costoCompra ?? null,
        uniMedida: dto.uniMedida ?? 59,
        tipoItem: dto.tipoItem ?? 1,
        tributos:
          dto.tributos && dto.tributos.length > 0 ? dto.tributos : ['20'],
        controlaStock: dto.controlaStock ?? false,
        stockMinimo: dto.stockMinimo ?? 0,
        activo: dto.activo ?? true,
        existencia: dto.existencia ?? 0,
        ...(variantesData.length > 0
          ? { variantes: { create: variantesData } }
          : {}),
      },
      include: { variantes: { orderBy: { orden: 'asc' } } },
    });

    return this.formatProducto(created);
  }

  async update(organizationId: string, id: string, dto: UpdateProductoDto) {
    await this.findById(organizationId, id);

    let nextCodigo: string | null | undefined = undefined;
    if (dto.codigo !== undefined) {
      nextCodigo = dto.codigo?.trim() ? dto.codigo.trim().toUpperCase() : null;
      if (nextCodigo) {
        const existing = await this.findByCodigo(organizationId, nextCodigo);
        if (existing && existing.id !== id) {
          throw new ConflictException(
            `Ya existe otro producto con el código '${nextCodigo}'`,
          );
        }
      }
    }

    const nextNombre =
      dto.nombre !== undefined ? dto.nombre.trim() || null : undefined;
    const nextDescripcion =
      dto.descripcion !== undefined
        ? dto.descripcion.trim() || dto.nombre?.trim() || undefined
        : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.variantes !== undefined) {
        await tx.productoVariante.deleteMany({ where: { productoId: id } });
      }
      const variantesData =
        dto.variantes !== undefined
          ? this.normalizeVariantes(dto.variantes)
          : undefined;

      return tx.producto.update({
        where: { id },
        data: {
          codigo: nextCodigo,
          nombre: nextNombre,
          descripcion: nextDescripcion,
          precioUni: dto.precioUni !== undefined ? dto.precioUni : undefined,
          costoCompra:
            dto.costoCompra !== undefined ? dto.costoCompra : undefined,
          uniMedida: dto.uniMedida,
          tipoItem: dto.tipoItem,
          tributos: dto.tributos,
          controlaStock: dto.controlaStock,
          stockMinimo: dto.stockMinimo,
          activo: dto.activo,
          existencia: dto.existencia,
          ...(variantesData && variantesData.length > 0
            ? { variantes: { create: variantesData } }
            : {}),
        },
        include: { variantes: { orderBy: { orden: 'asc' } } },
      });
    });

    return this.formatProducto(updated);
  }

  async ajustarStock(organizationId: string, id: string, cantidad: number) {
    const existing = await this.prisma.producto.findFirst({
      where: { id, organizationId },
    });
    if (!existing) {
      throw new NotFoundException(`Producto con id '${id}' no encontrado`);
    }

    const actual = Number(existing.existencia ?? 0);
    const nuevoStock = Math.max(0, actual + cantidad);
    const updated = await this.prisma.producto.update({
      where: { id },
      data: {
        controlaStock: true,
        existencia: nuevoStock,
      },
      include: { variantes: { orderBy: { orden: 'asc' } } },
    });

    return this.formatProducto(updated);
  }

  async remove(organizationId: string, id: string) {
    await this.findById(organizationId, id);
    await this.prisma.producto.delete({ where: { id } });
    return { success: true, message: 'Producto eliminado correctamente' };
  }
}
