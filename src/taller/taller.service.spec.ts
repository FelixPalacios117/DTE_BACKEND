import { BadRequestException } from '@nestjs/common';
import { EstadoOrdenTaller } from '@prisma/client';
import { TallerService } from './taller.service';

describe('TallerService — validación cierre', () => {
  const prismaMock = {} as any;
  const service = new TallerService(prismaMock);

  const baseOrden = {
    fechaTermino: null,
    fechaPromesa: null,
    trabajoRealizado: null,
  } as any;

  it('rechaza LISTO sin trabajo realizado', () => {
    expect(() =>
      (service as any).assertCierreOrden(EstadoOrdenTaller.LISTO, baseOrden, {
        fechaTermino: new Date('2026-12-03T15:00:00.000Z'),
      }),
    ).toThrow(BadRequestException);
  });

  it('rechaza LISTO sin fecha de entrega', () => {
    expect(() =>
      (service as any).assertCierreOrden(EstadoOrdenTaller.LISTO, baseOrden, {
        trabajoRealizado: 'Cambio de aceite y filtros completado.',
      }),
    ).toThrow(BadRequestException);
  });

  it('emite aviso si despacho sin firma del cliente', () => {
    const avisos = (service as any).buildOrdenAvisos({
      estado: EstadoOrdenTaller.DESPACHADO,
      firmaCliente: null,
    });
    expect(avisos.length).toBe(1);
  });

  it('rechaza CANCELADO sin motivo en observaciones', () => {
    expect(() =>
      (service as any).assertCancelacion(EstadoOrdenTaller.CANCELADO, '  xy '),
    ).toThrow(BadRequestException);
  });

  it('acepta LISTO con trabajo y fecha', () => {
    expect(() =>
      (service as any).assertCierreOrden(EstadoOrdenTaller.LISTO, baseOrden, {
        trabajoRealizado: 'Alineación y balanceo realizado.',
        fechaTermino: new Date('2026-12-03T18:00:00.000Z'),
      }),
    ).not.toThrow();
  });
});

describe('TallerService — citas', () => {
  it('rechaza crear CITA sin fechaCita', async () => {
    const prismaMock = {
      vehiculo: {
        upsert: jest.fn().mockResolvedValue({ id: 'v1' }),
      },
      ordenIngreso: { create: jest.fn() },
      correlativo: { upsert: jest.fn() },
    } as any;
    const service = new TallerService(prismaMock);
    jest
      .spyOn(service as any, 'nextNumeroOrden')
      .mockResolvedValue('ING-0001');

    await expect(
      service.crearOrden('org-1', 'user-1', {
        clienteNombre: 'Cliente Test',
        marca: 'Toyota',
        modelo: 'Corolla',
        placa: 'P111-111',
        estado: EstadoOrdenTaller.CITA,
      } as any),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('TallerService — agenda (smoke cita en día)', () => {
  it('clasifica cita del día por fechaCita aunque no tenga fechaIngreso', async () => {
    const fechaCita = new Date('2026-12-06T16:00:00-06:00');
    const prismaMock = {
      ordenIngreso: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'o-cita',
            estado: EstadoOrdenTaller.CITA,
            fechaCita,
            fechaIngreso: null,
            placa: 'P222-222',
            clienteNombre: 'Cliente Cita',
            numeroOrden: 'ING-0099',
            vehiculo: { id: 'v1', placa: 'P222-222' },
          },
        ]),
      },
    } as any;
    const service = new TallerService(prismaMock);
    jest
      .spyOn(service as any, 'todaySvYYYYMMDD')
      .mockReturnValue('2026-12-05');

    const res = await service.listarAgenda('org-1', '2026-12-06', false);

    expect(res.citas.some((c: { id: string }) => c.id === 'o-cita')).toBe(true);
    expect(res.fecha).toBe('2026-12-06');
    const where = prismaMock.ordenIngreso.findMany.mock.calls[0][0].where;
    expect(where.OR).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ fechaCita: expect.any(Object) }),
      ]),
    );
  });
});