import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  forwardRef,
} from '@nestjs/common';
import { MhAuthService } from './mh-auth.service';
import { MhConsultaService } from './mh-consulta.service';
import { MhHttpClient } from './mh-http.client';
import { MhIdEnvioService } from './mh-id-envio.service';

export interface MhRecepcionParsedResult {
  estado: 'PROCESADO' | 'OBSERVADO' | 'RECHAZADO';
  selloRecibido: string | null;
  codigoGeneracion: string | null;
  fhProcesamiento: string | null;
  clasificaMsg: string | null;
  codigoMsg: string | null;
  descripcionMsg: string | null;
  observaciones: string[];
  raw: Record<string, unknown>;
}

/**
 * Normaliza la respuesta cruda de POST /fesv/recepciondte del Ministerio de Hacienda.
 */
function unwrapMhRecepcionPayload(rawData: unknown): Record<string, unknown> {
  if (!rawData || typeof rawData !== 'object') return {};
  const root = rawData as Record<string, unknown>;
  const body = root.body;
  if (body && typeof body === 'object') {
    return body as Record<string, unknown>;
  }
  return root;
}

export function parseMhRecepcionResponse(
  rawData: unknown,
  fallbackCodigoGeneracion?: string | null,
): MhRecepcionParsedResult {
  const raw = unwrapMhRecepcionPayload(rawData);

  const rawEstado = String(raw.estado ?? '')
    .toUpperCase()
    .trim();
  const observaciones = Array.isArray(raw.observaciones)
    ? raw.observaciones.map((o) => String(o)).filter(Boolean)
    : [];

  let estado: 'PROCESADO' | 'OBSERVADO' | 'RECHAZADO' = 'RECHAZADO';
  if (rawEstado === 'PROCESADO') {
    estado = observaciones.length > 0 ? 'OBSERVADO' : 'PROCESADO';
  } else if (rawEstado === 'OBSERVADO') {
    estado = 'OBSERVADO';
  } else if (rawEstado === 'RECHAZADO') {
    estado = 'RECHAZADO';
  }

  return {
    estado,
    selloRecibido:
      typeof raw.selloRecibido === 'string' && raw.selloRecibido.trim()
        ? raw.selloRecibido.trim()
        : null,
    codigoGeneracion:
      typeof raw.codigoGeneracion === 'string' && raw.codigoGeneracion.trim()
        ? raw.codigoGeneracion.trim()
        : (fallbackCodigoGeneracion ?? null),
    fhProcesamiento:
      typeof raw.fhProcesamiento === 'string' && raw.fhProcesamiento.trim()
        ? raw.fhProcesamiento.trim()
        : null,
    clasificaMsg:
      typeof raw.clasificaMsg === 'string' ? raw.clasificaMsg : null,
    codigoMsg: typeof raw.codigoMsg === 'string' ? raw.codigoMsg : null,
    descripcionMsg:
      typeof raw.descripcionMsg === 'string'
        ? raw.descripcionMsg
        : typeof raw.message === 'string'
          ? raw.message
          : null,
    observaciones,
    raw,
  };
}

@Injectable()
export class MhRecepcionService {
  private readonly logger = new Logger(MhRecepcionService.name);

  constructor(
    private readonly mhAuthService: MhAuthService,
    private readonly mhHttpClient: MhHttpClient,
    private readonly mhIdEnvioService: MhIdEnvioService,
    @Inject(forwardRef(() => MhConsultaService))
    private readonly mhConsultaService: MhConsultaService,
  ) {}

  private sleep(ms: number): Promise<void> {
    if (ms <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      if (typeof timer.unref === 'function') {
        timer.unref();
      }
    });
  }

  async enviarDte(
    organizationId: string,
    dte: {
      codigoGeneracion: string;
      tipoDte: string;
      schemaVersion: number;
      jsonFirmado: unknown;
      jsonBody: unknown;
    },
  ): Promise<MhRecepcionParsedResult> {
    if (!dte.jsonFirmado || typeof dte.jsonFirmado !== 'string') {
      throw new BadRequestException(
        'El comprobante no tiene una firma JWS válida para transmitir al MH.',
      );
    }

    const jsonBody = (dte.jsonBody as Record<string, any>) || {};
    const identificacion =
      (jsonBody.identificacion as Record<string, any>) || {};

    const { token, ambiente: emisorAmbiente } =
      await this.mhAuthService.getValidToken(organizationId);
    const dteAmbiente = identificacion.ambiente
      ? String(identificacion.ambiente)
      : emisorAmbiente || '00';
    if (dteAmbiente !== (emisorAmbiente || '00')) {
      throw new BadRequestException(
        `El comprobante fue emitido para ambiente '${dteAmbiente}', pero el emisor está configurado en ambiente '${emisorAmbiente || '00'}'. Ajusta el ambiente del emisor o genera un nuevo borrador.`,
      );
    }
    const ambiente = dteAmbiente;
    const version = Number(identificacion.version || dte.schemaVersion || 2);
    const tipoDte = String(identificacion.tipoDte || dte.tipoDte || '01');

    const idEnvio = await this.mhIdEnvioService.incrementarIdEnvio(
      organizationId,
      ambiente,
    );

    const payload = {
      ambiente,
      idEnvio,
      version,
      tipoDte,
      documento: dte.jsonFirmado,
      codigoGeneracion: dte.codigoGeneracion,
    };

    const retryDelays = [2000, 4000];
    let response: Awaited<ReturnType<MhHttpClient['postJson']>> | null = null;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
      try {
        const res = await this.mhHttpClient.postJson(
          ambiente,
          '/fesv/recepciondte',
          payload,
          token,
        );

        if (res.status === 401) {
          this.logger.warn(
            `Token MH expirado/rechazado (401) al enviar codigoGeneracion=${dte.codigoGeneracion}; renovando sesión MH`,
          );
          await this.mhAuthService.invalidateToken(organizationId);
          const renewed = await this.mhAuthService.authenticate(organizationId);
          response = await this.mhHttpClient.postJson(
            ambiente,
            '/fesv/recepciondte',
            payload,
            renewed.token,
          );
          break;
        }

        if (res.status >= 500) {
          throw new BadRequestException(
            `El servicio de recepción del Ministerio de Hacienda respondió HTTP ${res.status}.`,
          );
        }

        response = res;
        break;
      } catch (err) {
        lastError = err;
        this.logger.warn(
          `Fallo intento ${attempt + 1} en recepción MH codigoGeneracion=${dte.codigoGeneracion}; consultando estado en MH`,
        );

        try {
          const consulta = await this.mhConsultaService.consultarDte(
            organizationId,
            dte.codigoGeneracion,
            ambiente,
          );
          if (
            consulta.estado === 'PROCESADO' ||
            consulta.estado === 'OBSERVADO'
          ) {
            this.logger.log(
              `DTE ${dte.codigoGeneracion} ya consta como ${consulta.estado} en MH tras consulta; omitiendo reenvío.`,
            );
            return consulta;
          }
        } catch {
          // Si la consulta también falla, continuar con el backoff de reintento
        }

        if (attempt < retryDelays.length) {
          await this.sleep(retryDelays[attempt]);
        }
      }
    }

    if (!response) {
      throw lastError instanceof Error
        ? lastError
        : new BadRequestException(
            'No se pudo transmitir el DTE al Ministerio de Hacienda tras los reintentos configurados.',
          );
    }

    const root =
      response.data && typeof response.data === 'object'
        ? (response.data as Record<string, unknown>)
        : {};
    const unwrapped = unwrapMhRecepcionPayload(response.data);
    const hasBusinessEstado =
      typeof unwrapped.estado === 'string' &&
      unwrapped.estado.trim().length > 0;

    if (root.status === 'ERROR' && !hasBusinessEstado) {
      const errMsg =
        (typeof root.message === 'string' && root.message) ||
        (typeof root.error === 'string' && root.error) ||
        `HTTP ${response.status}`;
      throw new BadRequestException(
        `El Ministerio de Hacienda no aceptó el envío: ${errMsg}`,
      );
    }

    if (!response.ok && !hasBusinessEstado) {
      const errMsg =
        (typeof root.message === 'string' && root.message) ||
        (typeof root.error === 'string' && root.error) ||
        `HTTP ${response.status}`;
      throw new BadRequestException(
        `El Ministerio de Hacienda no aceptó el envío (${response.status}): ${errMsg}`,
      );
    }

    const parsed = parseMhRecepcionResponse(
      response.data,
      dte.codigoGeneracion,
    );

    this.logger.log(
      `MH recepción codigoGeneracion=${dte.codigoGeneracion} ambiente=${ambiente} http=${response.status} estado=${parsed.estado} codigoMsg=${parsed.codigoMsg ?? 'N/A'}`,
    );

    return parsed;
  }
}
