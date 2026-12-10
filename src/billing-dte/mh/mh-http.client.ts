import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface MhHttpResponse<T = any> {
  status: number;
  ok: boolean;
  data: T;
}

@Injectable()
export class MhHttpClient {
  private readonly logger = new Logger(MhHttpClient.name);

  constructor(private readonly configService: ConfigService) {}

  getBaseUrl(ambiente?: string | null): string {
    const isProd = ambiente === '01';
    const raw = isProd
      ? (this.configService.get<string>('mh.apiUrlProd') ??
        'https://api.dtes.mh.gob.sv')
      : (this.configService.get<string>('mh.apiUrlTest') ??
        'https://apitest.dtes.mh.gob.sv');
    return raw.replace(/\/+$/, '');
  }

  async postForm<T = any>(
    ambiente: string | null | undefined,
    path: string,
    formParams: Record<string, string>,
    timeoutMs = 45000,
  ): Promise<MhHttpResponse<T>> {
    const url = `${this.getBaseUrl(ambiente)}${path.startsWith('/') ? path : `/${path}`}`;
    const body = new URLSearchParams(formParams).toString();

    return this.executeFetch<T>(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': 'Facturacion-DTE-SV/2.0',
        },
        body,
      },
      timeoutMs,
    );
  }

  async postJson<T = any>(
    ambiente: string | null | undefined,
    path: string,
    payload: unknown,
    bearerToken: string,
    timeoutMs = 45000,
  ): Promise<MhHttpResponse<T>> {
    const url = `${this.getBaseUrl(ambiente)}${path.startsWith('/') ? path : `/${path}`}`;
    const cleanToken = bearerToken.replace(/^Bearer\s+/i, '').trim();

    return this.executeFetch<T>(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${cleanToken}`,
          'User-Agent': 'Facturacion-DTE-SV/2.0',
        },
        body: JSON.stringify(payload),
      },
      timeoutMs,
    );
  }

  private async executeFetch<T>(
    url: string,
    init: RequestInit,
    timeoutMs: number,
  ): Promise<MhHttpResponse<T>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      });

      const text = await response.text();
      let data: any = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = { rawText: text };
        }
      }

      return {
        status: response.status,
        ok: response.ok,
        data: data as T,
      };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        this.logger.warn(`Timeout (${timeoutMs}ms) al conectar con MH: ${url}`);
        throw new BadRequestException(
          `Tiempo de espera agotado (${Math.round(timeoutMs / 1000)}s) al conectar con el Ministerio de Hacienda (503).`,
        );
      }
      this.logger.warn(
        `Error de red al conectar con MH (${url}): ${err?.message}`,
      );
      throw new BadRequestException(
        `No se pudo conectar con el servicio del Ministerio de Hacienda: ${err?.message || 'Error de red'}`,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
