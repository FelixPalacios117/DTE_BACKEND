import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { UpdateClienteDto } from './dto/update-cliente.dto';

@Injectable()
export class ClientesService {
  constructor(private readonly prisma: PrismaService) {}

  private formatCliente(c: any) {
    if (!c) return c;
    const hasDireccion = Boolean(
      c.direccionDepartamento ||
      c.direccionMunicipio ||
      c.direccionDistrito ||
      c.direccionComplemento,
    );
    return {
      ...c,
      direccion: hasDireccion
        ? {
            departamento: c.direccionDepartamento || '06',
            municipio: c.direccionMunicipio || '14',
            distrito: c.direccionDistrito || '01',
            complemento: c.direccionComplemento || '',
          }
        : null,
    };
  }

  async findAll(organizationId: string, search?: string) {
    const where: any = { organizationId };

    if (search?.trim()) {
      const term = search.trim();
      where.OR = [
        { nombre: { contains: term, mode: 'insensitive' } },
        { nombreComercial: { contains: term, mode: 'insensitive' } },
        { numDocumento: { contains: term, mode: 'insensitive' } },
        { nrc: { contains: term, mode: 'insensitive' } },
      ];
    }

    const list = await this.prisma.cliente.findMany({
      where,
      orderBy: { nombre: 'asc' },
    });

    return list.map((c) => this.formatCliente(c));
  }

  async findById(organizationId: string, id: string) {
    const cliente = await this.prisma.cliente.findFirst({
      where: { id, organizationId },
    });

    if (!cliente) {
      throw new NotFoundException(`Cliente con id '${id}' no encontrado`);
    }

    return this.formatCliente(cliente);
  }

  private normalizeDocumento(
    tipoDocumento: string,
    numDocumento: string,
  ): string {
    const isDuiOrNit = tipoDocumento === '13' || tipoDocumento === '36';
    return isDuiOrNit
      ? numDocumento.replace(/[^0-9]/g, '')
      : numDocumento.trim();
  }

  async findByDocumento(
    organizationId: string,
    tipoDocumento: string,
    numDocumento: string,
  ) {
    const cleanDoc = this.normalizeDocumento(tipoDocumento, numDocumento);
    return this.prisma.cliente.findUnique({
      where: {
        organizationId_tipoDocumento_numDocumento: {
          organizationId,
          tipoDocumento,
          numDocumento: cleanDoc,
        },
      },
    });
  }

  async create(organizationId: string, dto: CreateClienteDto) {
    const cleanDoc = this.normalizeDocumento(
      dto.tipoDocumento,
      dto.numDocumento,
    );
    const existing = await this.findByDocumento(
      organizationId,
      dto.tipoDocumento,
      cleanDoc,
    );

    if (existing) {
      throw new ConflictException(
        `Ya existe un cliente registrado con documento ${dto.tipoDocumento}-${cleanDoc}`,
      );
    }

    const depto = dto.direccion?.departamento || dto.direccionDepartamento;
    const muni = dto.direccion?.municipio || dto.direccionMunicipio;
    const dist = dto.direccion?.distrito || dto.direccionDistrito;
    const comp = dto.direccion?.complemento || dto.direccionComplemento;

    const cliente = await this.prisma.cliente.create({
      data: {
        organizationId,
        tipoDocumento: dto.tipoDocumento,
        numDocumento: cleanDoc,
        nrc: dto.nrc?.trim() || null,
        nombre: dto.nombre.trim(),
        nombreComercial: dto.nombreComercial?.trim() || null,
        telefono: dto.telefono?.trim() || null,
        correo: dto.correo?.toLowerCase().trim() || null,
        codActividad: dto.codActividad?.trim() || null,
        descActividad: dto.descActividad?.trim() || null,
        direccionDepartamento: depto?.trim() || null,
        direccionMunicipio: muni?.trim() || null,
        direccionDistrito: dist?.trim() || null,
        direccionComplemento: comp?.trim() || null,
      },
    });

    return this.formatCliente(cliente);
  }

  async update(organizationId: string, id: string, dto: UpdateClienteDto) {
    const current = await this.findById(organizationId, id);

    const targetTipoDoc = dto.tipoDocumento || current.tipoDocumento;
    const rawNumDoc = dto.numDocumento
      ? dto.numDocumento
      : current.numDocumento;
    const targetNumDoc = this.normalizeDocumento(targetTipoDoc, rawNumDoc);

    if (dto.tipoDocumento || dto.numDocumento) {
      const existing = await this.findByDocumento(
        organizationId,
        targetTipoDoc,
        targetNumDoc,
      );
      if (existing && existing.id !== id) {
        throw new ConflictException(
          `Ya existe otro cliente con documento ${targetTipoDoc}-${targetNumDoc}`,
        );
      }
    }

    const depto =
      dto.direccion?.departamento !== undefined
        ? dto.direccion?.departamento
        : dto.direccionDepartamento;
    const muni =
      dto.direccion?.municipio !== undefined
        ? dto.direccion?.municipio
        : dto.direccionMunicipio;
    const dist =
      dto.direccion?.distrito !== undefined
        ? dto.direccion?.distrito
        : dto.direccionDistrito;
    const comp =
      dto.direccion?.complemento !== undefined
        ? dto.direccion?.complemento
        : dto.direccionComplemento;

    const cliente = await this.prisma.cliente.update({
      where: { id },
      data: {
        tipoDocumento: dto.tipoDocumento,
        numDocumento: dto.numDocumento ? targetNumDoc : undefined,
        nrc: dto.nrc !== undefined ? dto.nrc?.trim() || null : undefined,
        nombre: dto.nombre?.trim(),
        nombreComercial:
          dto.nombreComercial !== undefined
            ? dto.nombreComercial?.trim() || null
            : undefined,
        telefono:
          dto.telefono !== undefined ? dto.telefono?.trim() || null : undefined,
        correo:
          dto.correo !== undefined
            ? dto.correo?.toLowerCase().trim() || null
            : undefined,
        codActividad:
          dto.codActividad !== undefined
            ? dto.codActividad?.trim() || null
            : undefined,
        descActividad:
          dto.descActividad !== undefined
            ? dto.descActividad?.trim() || null
            : undefined,
        direccionDepartamento:
          depto !== undefined ? depto?.trim() || null : undefined,
        direccionMunicipio:
          muni !== undefined ? muni?.trim() || null : undefined,
        direccionDistrito:
          dist !== undefined ? dist?.trim() || null : undefined,
        direccionComplemento:
          comp !== undefined ? comp?.trim() || null : undefined,
      },
    });

    return this.formatCliente(cliente);
  }

  async remove(organizationId: string, id: string) {
    await this.findById(organizationId, id);
    await this.prisma.cliente.delete({ where: { id } });
    return { success: true, message: 'Cliente eliminado correctamente' };
  }
}
