import { BadRequestException } from '@nestjs/common';
import { MhAuthService } from './mh-auth.service';
import { parseMhRecepcionResponse } from './mh-recepcion.service';

describe('MH Integration (EPIC-2 & EPIC-3)', () => {
  describe('parseMhRecepcionResponse', () => {
    it('debe desarrollar payload anidado en body (formato API MH)', () => {
      const inner = {
        estado: 'PROCESADO',
        selloRecibido: '20261201120000ABCDEF1234567890ABCDEF1234',
        codigoGeneracion: 'A1B2C3D4-E5F6-4789-9012-ABCDEF123456',
        observaciones: [],
      };
      const parsed = parseMhRecepcionResponse({ status: 'OK', body: inner });
      expect(parsed.estado).toBe('PROCESADO');
      expect(parsed.selloRecibido).toBe(inner.selloRecibido);
    });

    it('debe mapear respuesta PROCESADO con sello de recepción sin observaciones', () => {
      const fixture = {
        version: 2,
        ambiente: '00',
        versionApp: 2,
        estado: 'PROCESADO',
        codigoGeneracion: 'A1B2C3D4-E5F6-4789-9012-ABCDEF123456',
        selloRecibido: '20261201120000ABCDEF1234567890ABCDEF1234',
        fhProcesamiento: '01/12/2026 12:00:00',
        clasificaMsg: '10',
        codigoMsg: '001',
        descripcionMsg: 'RECIBIDO',
        observaciones: [],
      };

      const parsed = parseMhRecepcionResponse(fixture);

      expect(parsed.estado).toBe('PROCESADO');
      expect(parsed.selloRecibido).toBe(fixture.selloRecibido);
      expect(parsed.codigoGeneracion).toBe(fixture.codigoGeneracion);
      expect(parsed.codigoMsg).toBe('001');
      expect(parsed.descripcionMsg).toBe('RECIBIDO');
      expect(parsed.observaciones).toEqual([]);
    });

    it('debe mapear respuesta PROCESADO con observaciones como OBSERVADO', () => {
      const fixture = {
        estado: 'PROCESADO',
        selloRecibido: '20261201120000ABCDEF1234567890ABCDEF9999',
        codigoGeneracion: 'A1B2C3D4-E5F6-4789-9012-ABCDEF123456',
        codigoMsg: '002',
        descripcionMsg: 'RECIBIDO CON OBSERVACIONES',
        observaciones: ['Campo nombreComercial recomendado'],
      };

      const parsed = parseMhRecepcionResponse(fixture);

      expect(parsed.estado).toBe('OBSERVADO');
      expect(parsed.selloRecibido).toBe(fixture.selloRecibido);
      expect(parsed.observaciones).toEqual([
        'Campo nombreComercial recomendado',
      ]);
    });

    it('debe mapear respuesta RECHAZADO sin sello y conservar descripción y observaciones', () => {
      const fixture = {
        estado: 'RECHAZADO',
        selloRecibido: null,
        codigoMsg: '004',
        descripcionMsg: 'Error en estructura de documento',
        observaciones: ['El NIT del receptor no es válido'],
      };

      const parsed = parseMhRecepcionResponse(
        fixture,
        'FALLBACK-UUID-0000-0000-000000000001',
      );

      expect(parsed.estado).toBe('RECHAZADO');
      expect(parsed.selloRecibido).toBeNull();
      expect(parsed.codigoGeneracion).toBe(
        'FALLBACK-UUID-0000-0000-000000000001',
      );
      expect(parsed.descripcionMsg).toBe('Error en estructura de documento');
      expect(parsed.observaciones).toEqual([
        'El NIT del receptor no es válido',
      ]);
    });
  });

  describe('MhAuthService', () => {
    it('debe autenticar, cifrar y persistir mhTokenExpiresAt cuando no hay token vigente', async () => {
      const prismaMock: any = {
        emisor: {
          findUnique: jest.fn().mockResolvedValue({
            ambiente: '00',
            mhTokenEncrypted: null,
            mhTokenExpiresAt: null,
          }),
          update: jest.fn().mockResolvedValue({}),
        },
      };
      const cryptoMock: any = {
        encrypt: jest.fn((v: string) => `enc:${v}`),
        decrypt: jest.fn((v: string) => v.replace(/^enc:/, '')),
      };
      const emisorMock: any = {
        getDecryptedFiscalData: jest.fn().mockResolvedValue({
          ambiente: '00',
          mhUser: '06140101901011',
          mhPassword: 'secret-password',
        }),
      };
      const expSeconds = Math.floor(Date.now() / 1000) + 3600;
      const fakePayload = Buffer.from(
        JSON.stringify({ exp: expSeconds }),
      ).toString('base64url');
      const fakeJwt = `header.${fakePayload}.sig`;

      const httpMock: any = {
        postForm: jest.fn().mockResolvedValue({
          status: 200,
          ok: true,
          data: { status: 'OK', body: { token: `Bearer ${fakeJwt}` } },
        }),
      };

      const service = new MhAuthService(
        prismaMock,
        cryptoMock,
        emisorMock,
        httpMock,
      );

      const res = await service.getValidToken('org-1');

      expect(res.token).toBe(fakeJwt);
      expect(res.ambiente).toBe('00');
      expect(httpMock.postForm).toHaveBeenCalledWith('00', '/seguridad/auth', {
        user: '06140101901011',
        pwd: 'secret-password',
      });
      expect(prismaMock.emisor.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { organizationId: 'org-1' },
          data: expect.objectContaining({
            mhTokenEncrypted: `enc:${fakeJwt}`,
            mhTokenExpiresAt: expect.any(Date),
          }),
        }),
      );
    });

    it('debe lanzar BadRequestException clara cuando MH responde 401', async () => {
      const prismaMock: any = { emisor: { update: jest.fn() } };
      const cryptoMock: any = { encrypt: jest.fn(), decrypt: jest.fn() };
      const emisorMock: any = {
        getDecryptedFiscalData: jest.fn().mockResolvedValue({
          ambiente: '00',
          mhUser: '06140101901011',
          mhPassword: 'bad-password',
        }),
      };
      const httpMock: any = {
        postForm: jest.fn().mockResolvedValue({
          status: 401,
          ok: false,
          data: { message: 'Unauthorized' },
        }),
      };

      const service = new MhAuthService(
        prismaMock,
        cryptoMock,
        emisorMock,
        httpMock,
      );

      await expect(service.authenticate('org-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
