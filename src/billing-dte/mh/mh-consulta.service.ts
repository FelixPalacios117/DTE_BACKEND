import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { MhAuthService } from './mh-auth.service';
import { MhHttpClient } from './mh-http.client';
import {
  MhRecepcionParsedResult,
  parseMhRecepcionResponse,
} from './mh-recepcion.service';

@Injectable()
export class MhConsultaService {
  private readonly logger = new Logger(MhConsultaService.name);

  constructor(
    private readonly mhAuthService: MhAuthService,
    private readonly mhHttpClient: MhHttpClient,
  ) {}

  /**
   * Consulta el estado de un DTE ya enviado al MH (política de reintentos / re-sync).
   */
  async consultarDte(
    organizationId: string,
    codigoGeneracion: string,
    ambiente?: string,
  ): Promise<MhRecepcionParsedResult> {
    const code = codigoGeneracion?.trim().toUpperCase();
    if (!code) {
      throw new BadRequestException(
        'codigoGeneracion es requerido para consultar en el MH.',
      );
    }

    const { token, ambiente: emisorAmbiente } =
      await this.mhAuthService.getValidToken(organizationId);
    const env = ambiente || emisorAmbiente || '00';

    const payload = {
      ambiente: env,
      codigoGeneracion: code,
    };

    let response = await this.mhHttpClient.postJson(
      env,
      '/fesv/recepcion/consultadte',
      payload,
      token,
    );

    if (response.status === 401) {
      this.logger.warn(
        `Token MH expirado (401) al consultar codigoGeneracion=${code}; renovando sesión`,
      );
      await this.mhAuthService.invalidateToken(organizationId);
      const renewed = await this.mhAuthService.authenticate(organizationId);
      response = await this.mhHttpClient.postJson(
        env,
        '/fesv/recepcion/consultadte',
        payload,
        renewed.token,
      );
    }

    if (response.status >= 500) {
      throw new BadRequestException(
        `El servicio de consulta del Ministerio de Hacienda respondió HTTP ${response.status}. Intenta nuevamente.`,
      );
    }

    const root =
      response.data && typeof response.data === 'object'
        ? (response.data as Record<string, unknown>)
        : {};
    const unwrapped =
      root.body && typeof root.body === 'object'
        ? (root.body as Record<string, unknown>)
        : root;
    const hasBusinessEstado =
      typeof unwrapped.estado === 'string' &&
      unwrapped.estado.trim().length > 0;

    if (root.status === 'ERROR' && !hasBusinessEstado) {
      const errMsg =
        (typeof root.message === 'string' && root.message) ||
        (typeof root.error === 'string' && root.error) ||
        `HTTP ${response.status}`;
      throw new BadRequestException(
        `El Ministerio de Hacienda no pudo consultar el DTE: ${errMsg}`,
      );
    }

    if (!response.ok && !hasBusinessEstado) {
      const errMsg =
        (typeof root.message === 'string' && root.message) ||
        (typeof root.error === 'string' && root.error) ||
        `HTTP ${response.status}`;
      throw new BadRequestException(
        `Consulta MH fallida (${response.status}): ${errMsg}`,
      );
    }

    const parsed = parseMhRecepcionResponse(response.data, code);

    this.logger.log(
      `MH consulta codigoGeneracion=${code} ambiente=${env} http=${response.status} estado=${parsed.estado}`,
    );

    return parsed;
  }
}
