import { parseMhRecepcionResponse } from './mh-recepcion.service';

describe('MhConsultaService (parser reutilizado)', () => {
  it('parsea respuesta consultadte con body anidado', () => {
    const raw = {
      body: {
        estado: 'PROCESADO',
        codigoGeneracion: 'FF84E5DB-79C5-42CE-B415-EC510C53EFB5',
        selloRecibido: '20251201120000ABCDEF1234567890',
        descripcionMsg: 'RECIBIDO',
        observaciones: [],
      },
    };
    const parsed = parseMhRecepcionResponse(raw);
    expect(parsed.estado).toBe('PROCESADO');
    expect(parsed.selloRecibido).toBe('20251201120000ABCDEF1234567890');
  });
});
