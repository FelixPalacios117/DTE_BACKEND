# Schemas Oficiales MH — Normativa DTE 2.0 (El Salvador)

Paquete de referencia de esquemas JSON del Ministerio de Hacienda (DGII) utilizados para validación local y contratos de transmisión:

- `DTE-FE-v2.json` — Esquema oficial de Factura Electrónica (`tipoDte: "01"`, `version: 2`, Normativa 2.0). Cargado y compilado con Ajv en `src/billing-dte/dtes/validator/dte-validator.service.ts`.
- `bodies/BODY_RECEPCION_DTE.json` — Contrato de petición para recepción unitaria `POST /fesv/recepciondte` (`ambiente`, `idEnvio`, `version`, `tipoDte`, `documento` JWS RS512, `codigoGeneracion`).

## Endpoints MH asociados

- **Autenticación:** `POST /seguridad/auth` (`Content-Type: application/x-www-form-urlencoded`, parámetros `user` y `pwd`).
- **Recepción Unitaria:** `POST /fesv/recepciondte` (`Authorization: Bearer <token>`, cuerpo JSON según `BODY_RECEPCION_DTE.json`).
- **Consulta DTE:** `POST /fesv/recepcion/consultadte` (`Authorization: Bearer <token>`). Cuerpo: `bodies/BODY_CONSULTA_DTE.json`. Implementación: `mh-consulta.service.ts`, API `POST /v1/dte/:id/sincronizar-mh`.
