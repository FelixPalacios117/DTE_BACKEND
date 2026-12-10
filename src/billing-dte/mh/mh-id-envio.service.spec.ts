import { BadRequestException } from '@nestjs/common';
import { MhIdEnvioService } from './mh-id-envio.service';
import { MhRecepcionService } from './mh-recepcion.service';

describe('TASK-P0-01 & TASK-P0-02', () => {
  describe('MhIdEnvioService', () => {
    it('debe incrementar idEnvio consecutivamente (1 y luego 2)', async () => {
      let counter = 0;
      const prismaMock: any = {
        mhEnvioCounter: {
          upsert: jest.fn().mockImplementation(async () => {
            counter += 1;
            return { lastIdEnvio: counter };
          }),
        },
      };

      const service = new MhIdEnvioService(prismaMock);
      const first = await service.incrementarIdEnvio('org-1', '00');
      const second = await service.incrementarIdEnvio('org-1', '00');

      expect(first).toBe(1);
      expect(second).toBe(2);
    });
  });

  describe('MhRecepcionService retry + consulta recovery', () => {
    it('si recepciondte falla por timeout y consultarDte devuelve PROCESADO, retorna PROCESADO sin segundo POST', async () => {
      const authMock: any = {
        getValidToken: jest
          .fn()
          .mockResolvedValue({ token: 'tok-1', ambiente: '00' }),
        invalidateToken: jest.fn(),
        authenticate: jest.fn(),
      };
      const httpMock: any = {
        postJson: jest
          .fn()
          .mockRejectedValue(
            new BadRequestException('Tiempo de espera agotado (503)'),
          ),
      };
      const idEnvioMock: any = {
        incrementarIdEnvio: jest.fn().mockResolvedValue(42),
      };
      const consultaMock: any = {
        consultarDte: jest.fn().mockResolvedValue({
          estado: 'PROCESADO',
          selloRecibido: 'SELLO-RECUPERADO-123',
          codigoGeneracion: 'UUID-1',
          fhProcesamiento: '01/12/2026 21:00:00',
          clasificaMsg: '10',
          codigoMsg: '001',
          descripcionMsg: 'RECIBIDO',
          observaciones: [],
          raw: { estado: 'PROCESADO' },
        }),
      };

      const service = new MhRecepcionService(
        authMock,
        httpMock,
        idEnvioMock,
        consultaMock,
      );

      const res = await service.enviarDte('org-1', {
        codigoGeneracion: 'UUID-1',
        tipoDte: '01',
        schemaVersion: 2,
        jsonFirmado: 'eyJ.eyJ.sig',
        jsonBody: {
          identificacion: { ambiente: '00', version: 2, tipoDte: '01' },
        },
      });

      expect(res.estado).toBe('PROCESADO');
      expect(res.selloRecibido).toBe('SELLO-RECUPERADO-123');
      expect(httpMock.postJson).toHaveBeenCalledTimes(1);
      expect(consultaMock.consultarDte).toHaveBeenCalledTimes(1);
      expect(consultaMock.consultarDte).toHaveBeenCalledWith(
        'org-1',
        'UUID-1',
        '00',
      );
    });
  });
});
