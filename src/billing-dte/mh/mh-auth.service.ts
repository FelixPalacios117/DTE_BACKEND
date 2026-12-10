import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CryptoService } from '../../core/crypto/crypto.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { EmisorService } from '../emisor/emisor.service';
import { MhHttpClient } from './mh-http.client';

const TOKEN_REFRESH_SKEW_MS = 60_000;
const DEFAULT_TOKEN_TTL_MS = 23 * 60 * 60 * 1000;

@Injectable()
export class MhAuthService {
  private readonly logger = new Logger(MhAuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cryptoService: CryptoService,
    private readonly emisorService: EmisorService,
    private readonly mhHttpClient: MhHttpClient,
  ) {}

  private extractJwtExpiration(token: string): Date {
    try {
      const parts = token.split('.');
      if (parts.length === 3) {
        const seg = parts[1];
        const padded = seg + '='.repeat((4 - (seg.length % 4)) % 4);
        let payloadJson: string;
        try {
          payloadJson = Buffer.from(seg, 'base64url').toString('utf8');
        } catch {
          payloadJson = Buffer.from(padded, 'base64').toString('utf8');
        }
        const payload = JSON.parse(payloadJson) as { exp?: number };
        if (typeof payload.exp === 'number' && payload.exp > 0) {
          return new Date(payload.exp * 1000);
        }
      }
    } catch {
      // Fallback al TTL por defecto si el token no trae exp estándar
    }
    return new Date(Date.now() + DEFAULT_TOKEN_TTL_MS);
  }

  async authenticate(
    organizationId: string,
  ): Promise<{ token: string; expiresAt: Date; ambiente: string }> {
    const fiscal =
      await this.emisorService.getDecryptedFiscalData(organizationId);

    if (!fiscal.mhUser || !fiscal.mhPassword) {
      throw new BadRequestException(
        'Credenciales del Ministerio de Hacienda no configuradas. Ingresa tu usuario y clave API MH en Configuración.',
      );
    }

    const ambiente = fiscal.ambiente || '00';
    const response = await this.mhHttpClient.postForm<{
      status?: string;
      body?: { token?: string; user?: string; roles?: string[] };
      token?: string;
      message?: string;
      error?: string;
    }>(ambiente, '/seguridad/auth', {
      user: fiscal.mhUser,
      pwd: fiscal.mhPassword,
    });

    if (response.status === 401 || response.status === 403) {
      this.logger.warn(
        `Autenticación MH rechazada (${response.status}) para org=${organizationId} ambiente=${ambiente}`,
      );
      throw new BadRequestException(
        `Error de autenticación con el Ministerio de Hacienda (${response.status}). Verifica tus credenciales API MH.`,
      );
    }

    if (!response.ok || response.data?.status === 'ERROR') {
      const detail =
        response.data?.message ||
        response.data?.error ||
        `HTTP ${response.status}`;
      this.logger.warn(
        `Fallo en /seguridad/auth MH (${response.status}) para org=${organizationId}: ${detail}`,
      );
      throw new BadRequestException(
        `No se pudo autenticar con el Ministerio de Hacienda: ${detail}`,
      );
    }

    const rawToken = response.data?.body?.token || response.data?.token || '';
    const cleanToken = rawToken.replace(/^Bearer\s+/i, '').trim();

    if (!cleanToken) {
      throw new BadRequestException(
        'El Ministerio de Hacienda no devolvió un token de sesión válido.',
      );
    }

    const expiresAt = this.extractJwtExpiration(cleanToken);
    const encryptedToken = this.cryptoService.encrypt(cleanToken);

    await this.prisma.emisor.update({
      where: { organizationId },
      data: {
        mhTokenEncrypted: encryptedToken,
        mhTokenExpiresAt: expiresAt,
      },
    });

    this.logger.log(
      `Token MH renovado exitosamente para org=${organizationId} ambiente=${ambiente} expira=${expiresAt.toISOString()}`,
    );

    return { token: cleanToken, expiresAt, ambiente };
  }

  async getValidToken(
    organizationId: string,
  ): Promise<{ token: string; ambiente: string }> {
    const emisor = await this.prisma.emisor.findUnique({
      where: { organizationId },
      select: {
        ambiente: true,
        mhTokenEncrypted: true,
        mhTokenExpiresAt: true,
      },
    });

    if (!emisor) {
      throw new NotFoundException('Emisor no configurado');
    }

    if (
      emisor.mhTokenEncrypted &&
      emisor.mhTokenExpiresAt &&
      emisor.mhTokenExpiresAt.getTime() > Date.now() + TOKEN_REFRESH_SKEW_MS
    ) {
      try {
        const token = this.cryptoService.decrypt(emisor.mhTokenEncrypted);
        if (token) {
          return { token, ambiente: emisor.ambiente || '00' };
        }
      } catch {
        // Si falla el descifrado por rotación de llave, re-autenticar
      }
    }

    const auth = await this.authenticate(organizationId);
    return { token: auth.token, ambiente: auth.ambiente };
  }

  async invalidateToken(organizationId: string): Promise<void> {
    await this.prisma.emisor.updateMany({
      where: { organizationId },
      data: {
        mhTokenEncrypted: null,
        mhTokenExpiresAt: null,
      },
    });
  }
}
