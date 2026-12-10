export function assertAllowedDatabaseUrl(
  databaseUrl: string | undefined,
): void {
  if (!databaseUrl?.trim()) {
    throw new Error(
      'DATABASE_URL no está definida. Usa PostgreSQL local del proyecto DTE.',
    );
  }

  const lower = databaseUrl.toLowerCase();

  if (!lower.startsWith('postgresql://') && !lower.startsWith('postgres://')) {
    throw new Error(
      'DATABASE_URL debe ser PostgreSQL (postgresql://). Este proyecto no usa otros motores de base de datos.',
    );
  }
}
