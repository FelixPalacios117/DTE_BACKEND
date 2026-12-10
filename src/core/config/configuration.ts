export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3001', 10),
  databaseUrl: process.env.DATABASE_URL,
  mh: {
    apiUrlTest: process.env.MH_API_URL_TEST ?? 'https://apitest.dtes.mh.gob.sv',
    apiUrlProd: process.env.MH_API_URL_PROD ?? 'https://api.dtes.mh.gob.sv',
  },
  corsOrigins: (
    process.env.CORS_ORIGINS ??
      'http://localhost:3003,http://localhost:3000,http://localhost:3002,http://localhost:3004'
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
});
