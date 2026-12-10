import * as crypto from 'crypto';

export function base64UrlEncode(input: Buffer | string): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  return buf
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export function base64UrlDecode(str: string): string {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64').toString('utf8');
}

export interface JwsSignOptions {
  privateKeyPem: string;
  alg?: 'RS512';
}

/**
 * Genera una firma JWS Compact Serialization (RFC 7515) usando RS512
 * según las especificaciones técnicas del Ministerio de Hacienda de El Salvador.
 */
export function signDteJws(
  payload: Record<string, any>,
  options: JwsSignOptions,
): string {
  const header = {
    alg: options.alg || 'RS512',
    typ: 'JWT',
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const signer = crypto.createSign('RSA-SHA512');
  signer.update(signingInput, 'utf8');
  signer.end();

  const signature = signer.sign(options.privateKeyPem);
  const encodedSignature = base64UrlEncode(signature);

  return `${signingInput}.${encodedSignature}`;
}

/**
 * Verifica la firma JWS usando la clave pública RSA correspondiente
 */
export function verifyDteJws(jws: string, publicKeyPem: string): boolean {
  try {
    const parts = jws.split('.');
    if (parts.length !== 3) return false;

    const [headerB64, payloadB64, signatureB64] = parts;
    const signingInput = `${headerB64}.${payloadB64}`;

    let sigBase64 = signatureB64.replace(/-/g, '+').replace(/_/g, '/');
    while (sigBase64.length % 4) {
      sigBase64 += '=';
    }
    const signatureBuffer = Buffer.from(sigBase64, 'base64');

    const verifier = crypto.createVerify('RSA-SHA512');
    verifier.update(signingInput, 'utf8');
    verifier.end();

    return verifier.verify(publicKeyPem, signatureBuffer);
  } catch {
    return false;
  }
}
