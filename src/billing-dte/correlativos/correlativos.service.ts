import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';

export interface CorrelativoResult {
  tipoDte: string;
  establecimiento: string;
  puntoVenta: string;
  siguienteNumero: number;
  numeroControlSiguiente: string;
}

@Injectable()
export class CorrelativosService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Formatea el número de control oficial del MH El Salvador:
   * DTE-{tipoDte}-{establecimiento}{puntoVenta}-{15 dígitos}
   * Ejemplo: DTE-01-00010001-000000000000001
   */
  formatearNumeroControl(
    tipoDte: string,
    establecimiento: string,
    puntoVenta: string,
    numero: number | bigint,
  ): string {
    const formattedTipo = tipoDte.padStart(2, '0');
    const formattedEstablecimiento = establecimiento.padStart(4, '0');
    const formattedPunto = puntoVenta.padStart(4, '0');
    const formattedNum = numero.toString().padStart(15, '0');

    return `DTE-${formattedTipo}-${formattedEstablecimiento}${formattedPunto}-${formattedNum}`;
  }

  /**
   * Consulta cuál será el siguiente correlativo sin incrementarlo
   */
  async getSiguienteCorrelativo(
    organizationId: string,
    tipoDte: string,
    establecimiento = '0001',
    puntoVenta = '0001',
  ): Promise<CorrelativoResult> {
    const record = await this.prisma.correlativo.findUnique({
      where: {
        organizationId_tipoDte_establecimiento_puntoVenta: {
          organizationId,
          tipoDte,
          establecimiento,
          puntoVenta,
        },
      },
    });

    const siguienteNumero = record ? Number(record.ultimoNumero) + 1 : 1;
    const numeroControlSiguiente = this.formatearNumeroControl(
      tipoDte,
      establecimiento,
      puntoVenta,
      siguienteNumero,
    );

    return {
      tipoDte,
      establecimiento,
      puntoVenta,
      siguienteNumero,
      numeroControlSiguiente,
    };
  }

  /**
   * Incrementa atómicamente el correlativo en PostgreSQL mediante atomic upsert increment
   * Garantiza que dos emisiones concurrentes no obtengan el mismo número de control
   */
  async incrementarCorrelativo(
    organizationId: string,
    tipoDte: string,
    establecimiento = '0001',
    puntoVenta = '0001',
  ): Promise<{ numeroAsignado: number; numeroControl: string }> {
    const record = await this.prisma.correlativo.upsert({
      where: {
        organizationId_tipoDte_establecimiento_puntoVenta: {
          organizationId,
          tipoDte,
          establecimiento,
          puntoVenta,
        },
      },
      create: {
        organizationId,
        tipoDte,
        establecimiento,
        puntoVenta,
        ultimoNumero: BigInt(1),
      },
      update: {
        ultimoNumero: { increment: 1 },
      },
    });

    const numeroAsignado = Number(record.ultimoNumero);
    const numeroControl = this.formatearNumeroControl(
      tipoDte,
      establecimiento,
      puntoVenta,
      numeroAsignado,
    );

    return {
      numeroAsignado,
      numeroControl,
    };
  }

  /**
   * Listar todos los correlativos configurados para la organización
   */
  async listarCorrelativos(organizationId: string) {
    const list = await this.prisma.correlativo.findMany({
      where: { organizationId },
      orderBy: [{ tipoDte: 'asc' }, { establecimiento: 'asc' }],
    });

    return list.map((c) => ({
      id: c.id,
      tipoDte: c.tipoDte,
      establecimiento: c.establecimiento,
      puntoVenta: c.puntoVenta,
      ultimoNumero: Number(c.ultimoNumero),
      siguienteNumero: Number(c.ultimoNumero) + 1,
      numeroControlSiguiente: this.formatearNumeroControl(
        c.tipoDte,
        c.establecimiento,
        c.puntoVenta,
        Number(c.ultimoNumero) + 1,
      ),
      updatedAt: c.updatedAt,
    }));
  }

  /**
   * Ajustar manualmente un correlativo (Solo Administrador)
   */
  async ajustarCorrelativo(
    organizationId: string,
    tipoDte: string,
    establecimiento: string,
    puntoVenta: string,
    nuevoNumero: number,
  ) {
    if (nuevoNumero < 0) {
      throw new BadRequestException(
        'El número de correlativo no puede ser negativo.',
      );
    }

    const formattedTipo = tipoDte.padStart(2, '0');
    const formattedEstablecimiento = establecimiento.padStart(4, '0');
    const formattedPunto = puntoVenta.padStart(4, '0');
    const prefix = `DTE-${formattedTipo}-${formattedEstablecimiento}${formattedPunto}-`;

    // Proteger contra retrocesos por debajo de DTEs ya emitidos para evitar colisiones
    const highestDte = await this.prisma.dte.findFirst({
      where: {
        organizationId,
        numeroControl: { startsWith: prefix },
      },
      select: { numeroControl: true },
      orderBy: { numeroControl: 'desc' },
    });

    if (highestDte && highestDte.numeroControl) {
      const parts = highestDte.numeroControl.split('-');
      const lastSeq = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(lastSeq) && nuevoNumero < lastSeq) {
        throw new BadRequestException(
          `No es posible ajustar el correlativo a ${nuevoNumero} porque ya existen DTEs emitidos con número de control hasta ${lastSeq} (${highestDte.numeroControl}). El nuevo número debe ser mayor o igual a ${lastSeq} para evitar duplicados.`,
        );
      }
    }

    const record = await this.prisma.correlativo.upsert({
      where: {
        organizationId_tipoDte_establecimiento_puntoVenta: {
          organizationId,
          tipoDte,
          establecimiento,
          puntoVenta,
        },
      },
      create: {
        organizationId,
        tipoDte,
        establecimiento,
        puntoVenta,
        ultimoNumero: BigInt(nuevoNumero),
      },
      update: {
        ultimoNumero: BigInt(nuevoNumero),
      },
    });

    return {
      tipoDte: record.tipoDte,
      establecimiento: record.establecimiento,
      puntoVenta: record.puntoVenta,
      ultimoNumero: Number(record.ultimoNumero),
      numeroControlSiguiente: this.formatearNumeroControl(
        record.tipoDte,
        record.establecimiento,
        record.puntoVenta,
        Number(record.ultimoNumero) + 1,
      ),
    };
  }
}
