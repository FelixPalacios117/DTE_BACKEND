import { rm } from 'fs/promises';
import { join } from 'path';

export const TALLER_UPLOAD_ROOT =
  process.env.TALLER_UPLOAD_DIR?.trim() ||
  join(process.cwd(), 'uploads', 'taller');

export const MAX_FOTOS_POR_ORDEN = 12;
export const MAX_FOTO_BYTES = 5 * 1024 * 1024;

export const FOTO_MIME_PERMITIDOS = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export function tallerFotoAbsPath(storageKey: string): string {
  return join(TALLER_UPLOAD_ROOT, storageKey);
}

export async function removeOrdenUploadDir(
  organizationId: string,
  ordenId: string,
): Promise<void> {
  const abs = join(TALLER_UPLOAD_ROOT, organizationId, ordenId);
  await rm(abs, { recursive: true, force: true });
}
