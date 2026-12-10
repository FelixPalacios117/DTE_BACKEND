import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

@Injectable()
export class CryptoService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly key: Buffer;

  constructor(private readonly configService: ConfigService) {
    const rawKey =
      this.configService.get<string>('ENCRYPTION_KEY') ||
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    // Si es hex de 64 caracteres, parsear a 32 bytes; si no, derivar hash SHA-256
    if (rawKey.length === 64 && /^[0-9a-fA-F]+$/.test(rawKey)) {
      this.key = Buffer.from(rawKey, 'hex');
    } else {
      this.key = crypto.createHash('sha256').update(rawKey).digest();
    }
  }

  /**
   * Cifra un texto plano usando AES-256-GCM.
   * Retorna cadena en formato: iv.authTag.ciphertext (en hex)
   */
  encrypt(plainText: string): string {
    if (!plainText) return '';
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);

    let encrypted = cipher.update(plainText, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    return `${iv.toString('hex')}:${authTag}:${encrypted}`;
  }

  /**
   * Descifra una cadena en formato iv:authTag:ciphertext (en hex)
   */
  decrypt(cipherTextWithMeta: string): string {
    if (!cipherTextWithMeta) return '';
    const parts = cipherTextWithMeta.split(':');
    if (parts.length !== 3) {
      throw new Error('Formato de texto cifrado inválido.');
    }

    const [ivHex, authTagHex, encryptedHex] = parts;
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv);

    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  /**
   * Enmascara un secreto para respuestas públicas o API logs.
   * Si tiene longitud, muestra solo "***" o primeros/últimos caracteres.
   */
  maskSecret(secret: string | null | undefined): string {
    if (!secret) return '';
    return '********';
  }
}
