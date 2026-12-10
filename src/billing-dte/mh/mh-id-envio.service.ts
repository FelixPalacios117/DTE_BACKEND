import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';

@Injectable()
export class MhIdEnvioService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Incrementa atómicamente el correlativo idEnvio por organización y ambiente (00 / 01).
   */
  async incrementarIdEnvio(
    organizationId: string,
    ambiente = '00',
  ): Promise<number> {
    const cleanAmbiente = ambiente === '01' ? '01' : '00';
    const record = await this.prisma.mhEnvioCounter.upsert({
      where: {
        organizationId_ambiente: {
          organizationId,
          ambiente: cleanAmbiente,
        },
      },
      create: {
        organizationId,
        ambiente: cleanAmbiente,
        lastIdEnvio: 1,
      },
      update: {
        lastIdEnvio: { increment: 1 },
      },
    });
    return record.lastIdEnvio;
  }
}
