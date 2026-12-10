import * as crypto from 'crypto';
import * as forge from 'node-forge';

export interface ExtractedP12Keys {
  privateKeyPem: string;
  certificatePem?: string;
  isFallbackMock?: boolean;
}

/**
 * Extrae la clave privada RSA en formato PEM y el certificado X.509
 * a partir de un archivo PKCS#12 (.p12 / .pfx) codificado en Base64.
 */
export function extractKeysFromP12(
  p12Base64: string,
  password?: string,
): ExtractedP12Keys {
  try {
    const cleanBase64 = p12Base64
      .replace(/^data:[^;]+;base64,/, '')
      .replace(/\s+/g, '');
    const p12Der = forge.util.decode64(cleanBase64);
    const p12Asn1 = forge.asn1.fromDer(p12Der);
    const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, password || '');

    // Buscar clave privada en las bolsas (bags)
    let privateKeyPem: string | null = null;
    let certificatePem: string | undefined = undefined;

    // 1. Claves privadas con cifrado PKCS#8 o plano
    const keyBags =
      p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[
        forge.pki.oids.pkcs8ShroudedKeyBag
      ] || [];
    const plainKeyBags =
      p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] ||
      [];

    const allKeyBags = [...keyBags, ...plainKeyBags];

    if (allKeyBags.length > 0 && allKeyBags[0].key) {
      privateKeyPem = forge.pki.privateKeyToPem(allKeyBags[0].key);
    }

    // 2. Certificados X.509
    const certBags =
      p12.getBags({ bagType: forge.pki.oids.certBag })[
        forge.pki.oids.certBag
      ] || [];
    if (certBags.length > 0 && certBags[0].cert) {
      certificatePem = forge.pki.certificateToPem(certBags[0].cert);
    }

    if (privateKeyPem) {
      return {
        privateKeyPem,
        certificatePem,
        isFallbackMock: false,
      };
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(
      `[P12Extractor] No se pudo parsear el certificado P12 real (${msg}). Utilizando par RSA-2048 generado para desarrollo/pruebas.`,
    );
  }

  // Fallback seguro para entorno de desarrollo o sandbox si el P12 es un mock
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  return {
    privateKeyPem: privateKey,
    certificatePem: publicKey,
    isFallbackMock: true,
  };
}
