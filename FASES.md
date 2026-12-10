# Fases — API de facturación electrónica (El Salvador / MH)

Objetivo de este repo: **transmitir DTE válidos al Ministerio de Hacienda** (ambiente `00` primero, luego `01`), con firma, sello de recepción, consulta y representación gráfica, bajo la **Normativa de Cumplimiento DTE 2.0**. El módulo de taller queda **fuera de alcance** hasta cerrar el core DTE.

El front (`DTE_SYS`) consume esta API; cada fase indica qué debe existir del lado web para probar de punta a punta.

**Normativa de referencia:** [factura.gob.sv](https://www.factura.gob.sv) → Documentos técnicos (Normativa 2.0, Manual del Sistema de Transmisión 2.0, paquete `svfe-json-schemas.zip`). Copia comunitaria renombrada: [herson/dte-json-schemas](https://github.com/herson/dte-json-schemas).

**Inventario test/prod MH, qué falta / qué hay:** [`../NORMATIVA_MH_ESTADO.md`](../NORMATIVA_MH_ESTADO.md) (raíz del monorepo).

---

## Normativa DTE 2.0 — decisión y versiones de esquema

A partir de esta hoja de ruta, **no se considera “hecho”** un entregable fiscal si solo cumple esquemas de la normativa anterior (~v1.2). La validación, el armado del JSON y la transmisión deben usar los **JSON Schema y `identificacion.version` de la fila 2.0** de la tabla siguiente.

| `tipoDte` | Documento | `identificacion.version` (2.0) | Archivo schema (referencia) |
|-----------|-----------|--------------------------------|-----------------------------|
| `01` | Factura electrónica (FE) | **2** | `DTE-FE-v2.json` |
| `03` | Comprobante crédito fiscal (CCF) | **4** | `DTE-CCFE-v4.json` |
| `04` | Nota de remisión | **4** | `DTE-NRE-v4.json` |
| `05` | Nota de crédito | **4** | `DTE-NCE-v4.json` |
| `06` | Nota de débito | **4** | `DTE-NDE-v4.json` |
| `07` | Comprobante de retención | **2** | `DTE-CRE-v2.json` |
| `08` | Comprobante de liquidación | **2** | `DTE-CLE-v2.json` |
| `09` | Doc. contable liquidación | **2** | `DTE-DCLE-v2.json` |
| `11` | Factura de exportación | **3** | `DTE-FEXE-v3.json` |
| `14` | Factura sujeto excluido | **2** | `DTE-FSEE-v2.json` |
| `15` | Comprobante de donación | **2** | `DTE-CDE-v2.json` |
| — | Evento invalidación | (evento) | `EVT-INVALIDACION-v3.json` + `BODY_EVT_INVALIDACION.json` |
| — | Evento contingencia | (evento) | `EVT-CONTINGENCIA-v4.json` |
| — | Evento retorno | (evento) | `EVT-RETORNO-v1.json` |
| — | Evento operaciones especiales | (evento) | `EVT-OPERACIONES-ESPECIALES-v1.json` |

**Cambios 2.0 que afectan diseño de datos y UI (MVP `01`):**

- Campo **`distrito`** en direcciones de emisor y receptor (catálogos geográficos vigentes).
- **`identificacion.version: 2`** en toda FE nueva; el MH rechaza o no sella si el par tipo/versión no coincide con el schema.
- Número de control y reglas del Anexo VI / Manual Sistema de Transmisión **2.0** (no improvisar formatos tipo `M001P001` en contingencia local).
- Estados de recepción alineados al MH: **PROCESADO / RECHAZADO / OBSERVADO** (persistir respuesta cruda en `respuesta_mh`; evitar estados solo internos como sustituto del sello).
- Cuerpo de recepción unitaria: `BODY_RECEPCION_DTE.json` según paquete oficial.

**Ubicación de schemas en el repo (objetivo):** `DTE_BACKEND/schemas/mh/` (copia versionada del zip MH, sin editar). Validación con **Ajv** en armado de borrador, pre-firma y pre-transmisión.

### Línea base del código vs objetivo 2.0 (actualizado)

| Pieza | Estado |
|-------|--------|
| Armado FE `01` | ✅ `identificacion.version: 2` + `DTE-FE-v2.json` |
| Validación JSON | ✅ **Ajv** + `validationErrors` con `path` |
| Direcciones | ✅ **distrito** en emisor/receptor |
| Firma | ✅ JWS RS512; re-Ajv pre-firma; bloqueo P12 mock en `production` |
| Transmisión MH | ✅ **Real** con `MH_TRANSMISSION_ENABLED=true` (`mh-auth`, `mh-recepcion`); modo local simulado si flag `false` |
| Invalidación | ⚠️ Local + flag `invalidacionSimulada` (evento v3 al MH en Fase 8) |
| Contingencia MH | ❌ Fase 9 |
| Consulta API MH | ❌ (solo QR consulta pública en PDF) |
| Envío SMTP PDF al cliente | ❌ (sí campo `correo` en JSON DTE) |

**Retirado:** rutas y datos de **FE schema v1** y emisor paralelo en el front (`dte_local_*_v1`).

---

## Base de datos (decisión fija)

| Sí | No |
|----|-----|
| **PostgreSQL propio** del proyecto (Docker local en dev; instancia dedicada en prod) | Otros motores como BD principal del producto |
| **Prisma** + migraciones en este repo | Acoplamiento SQL directo a bases de terceros |
| Datos DTE, emisores, clientes, productos, taller, archivos **solo en esta BD** | Usar un ERP externo como fuente de verdad sin API explícita |

Integración futura con sistemas externos (si hace falta): **API o export/import**, no SQL compartido.

El front **no tiene base de datos**; todo persiste en la API vía `DATABASE_URL` → **PostgreSQL**.

---

## Perfil operativo (taller pequeño — referencia de carga)

Volumen **bajo**; el diseño prioriza **simplicidad** frente a escalado horizontal.

| Métrica (orden de magnitud) | Valor |
|-----------------------------|--------|
| Facturas / DTE al MH al día | **≤ 25** (taller chico; techo máximo esperado) |
| **Cajeros facturando** | **1** en la práctica (hasta 2 sin cambiar infra) |
| Concurrencia real | Casi nunca 2 transmisiones a la vez; diseño **single-session** |
| Fotos / archivos al día (módulo taller, futuro) | ~**20** |
| Otros usuarios | Dueño/admin ocasional (config, consultas), no segundo cajero |

**Consecuencias de arquitectura:**

| Pieza | Decisión |
|-------|----------|
| **Redis / BullMQ** | **No** en Fases 0–8; contingencia y reintentos **síncronos** en código |
| **Token JWT MH** | Tabla en **Postgres** (o memoria si solo hay un proceso); **lazy refresh** (ver Fase 5) |
| **PDF** | Generación en la misma petición o endpoint simple; sin worker dedicado |
| **Archivos** (fotos, PDF) | Carpeta en disco del servidor o almacenamiento objeto mínimo; **~600 fotos/mes** ≈ pocos GB/año si se comprimen en el cliente |
| **Lotes MH** (`recepcionlote`) | **No** necesarios a este volumen |
| **Servidor** | 2–4 GB RAM es suficiente para API + Postgres en un solo host |

Si el negocio crece mucho, se revisa colas y hosting; no se optimiza por adelantado.

---

## Testing transversal (a partir de Fase 5)

A partir de Fase 5, **cada fase debe incluir al menos 1 test e2e** que cubra el camino feliz del entregable. Usar la suite de tests de NestJS (`supertest`) para validar:

- Smoke: health + auth + crear borrador **FE v2** + firmar + transmitir → sello real
- Regresión al agregar tipos de documento (`03` v4, `05` v4, etc.)
- Validación **Ajv** contra schemas 2.0 y prueba en ambiente test MH (`00`)

---

## Fase 0 — Fundación del proyecto

**Meta:** API ejecutable, configurable y documentada, sin lógica DTE todavía.

| Entregable | Detalle |
|------------|---------|
| Proyecto NestJS + TypeScript | Estructura `core` / `billing-dte` (carpetas vacías o stubs) |
| Config por entorno | `NODE_ENV`, URLs MH test/prod, puerto, secrets vía env |
| Postgres en dev | **PostgreSQL** (Docker Compose *opcional* o instalación Windows); **sin Redis** |
| Prisma | Schema base: `Organization`, `User`, migración inicial |
| OpenAPI / Swagger | Ruta `/api/docs`, convención `/v1/...` |
| Health | `GET /v1/health` (API + DB) |

**Criterio de hecho:** `docker compose up` + `npm run dev` responde health; Swagger accesible.

**Dependencia front:** ninguna obligatoria (opcional página "API online").

**Estado:** ✅ Implementado (NestJS, Prisma/Postgres, `/v1/health`, Swagger `/api/docs`, guard `database-url`).

---

## Fase 1A — Autenticación y multi-tenant

**Meta:** Usuarios autenticados con aislamiento por organización. **Sin lógica fiscal todavía.**

| Entregable | Detalle |
|------------|---------|
| Auth JWT | Registro, login, refresh token; hash bcrypt |
| RBAC mínimo | Roles `admin` y `operador`; guard decorador en endpoints |
| Multi-tenant | `organization_id` en recursos; queries filtradas por org del usuario autenticado |
| Prisma | Campo `role` en `User`; migración |

**Criterio de hecho:** login vía API; crear organización; asignar usuario; refresh token funcional; un endpoint protegido devuelve 401 sin token y 200 con token.

**Dependencia front:** Fase 1 web (login / logout).

---

## Fase 1B — Perfil emisor y seguridad fiscal

**Meta:** Datos fiscales del emisor almacenados de forma segura. Prerrequisito para armar documentos.

| Entregable | Detalle |
|------------|---------|
| Perfil emisor | NIT, NRC, razón social, dirección (**depto, municipio, distrito**, complemento), actividad económica, ambiente (`00`/`01`) |
| Credenciales MH | Usuario/clave API MH **cifrados en BD** (AES-256 o similar); nunca en logs ni respuestas |
| Certificado firma | `.p12` / material de firma almacenado cifrado; endpoint solo admin para subir/rotar |
| Prisma | Modelo `Emisor` (o `IssuerProfile`) vinculado a `Organization`; campos cifrados |

**Criterio de hecho:** guardar emisor y credenciales en test; subir `.p12`; verificar que GET no expone secretos (devuelve `"mhPassword": "***"`).

**Dependencia front:** Fase 1 web (pantalla configuración emisor, upload P12).

---

## Fase 2 — Catálogos, maestros y correlativos

**Meta:** Datos de referencia para armar documentos sin hardcodear códigos. Numeración controlada.

| Entregable | Detalle |
|------------|---------|
| Sincronización / seed catálogos | Tipos doc, tributos, unidades, formas de pago, condición operación, municipios, etc. (según CAT oficiales) |
| CRUD clientes (receptores) | NIT/DUI, NRC si aplica, nombre, correo, dirección con **distrito** (2.0) |
| CRUD productos/servicios | Código interno, descripción, precio, unidad, tipo ítem, tributos |
| Correlativos | Modelo `Correlativo` (`tipo_dte`, `establecimiento`, `punto_venta`, `ultimo_numero`); incremento atómico con `SELECT ... FOR UPDATE` o secuencia PG; endpoint `GET` para consultar siguiente correlativo; sin duplicar `codigoGeneracion` |

**Criterio de hecho:** API devuelve catálogos vigentes; alta de cliente/producto asociado a la org; correlativos incrementan sin colisión.

**Dependencia front:** Fase 2 web (maestros + selects en formularios).

---

## Fase 3 — Armado, validación del JSON DTE (Normativa 2.0) y modelo persistente

**Meta:** Generar JSON **FE `01` versión 2** conforme a `DTE-FE-v2.json` **antes** de firmar. Definir y mantener la tabla central `Dte` en Prisma.

| Entregable | Detalle |
|------------|---------|
| Modelo `Dte` en Prisma | `codigo_generacion` (UUID v4, unique), `tipo_dte`, `schema_version` (p. ej. `2` para FE), `estado` (BORRADOR/FIRMADO + estados MH POST-TRANSMISIÓN: PROCESADO/RECHAZADO/OBSERVADO/INVALIDADO), `json_body`, `json_firmado`, `sello_recibido`, `respuesta_mh`, multi-tenant |
| Esquemas MH 2.0 | Carpeta `schemas/mh/`; **Ajv** + `ajv-formats`; selector schema por `tipoDte` + `identificacion.version` |
| Emisión FE `01` | `identificacion.version: **2**`, número de control según correlativo MH 2.0, emisor/receptor con **distrito**, cuerpo/resumen según schema |
| Previsualizar | `POST /v1/dte/previsualizar` valida con Ajv y devuelve errores con `instancePath` |
| Reglas de negocio | Totales IVA FE 01, norma ≥ USD 200, redondeos; solo lo que el schema no cubre |
| Modo borrador | Persistir JSON sin firma; estado `BORRADOR` |
| Migración desde v1 | Script o migración one-shot de borradores v1 → v2 (solo si existen en BD); **no** emitir v1 en verde |

**Criterio de hecho:** `POST /v1/dte/borrador` tipo `01` con `identificacion.version === 2` pasa **Ajv `DTE-FE-v2.json`** sin errores; rechazos del validador se exponen al front por campo.

**Dependencia front:** Fase 3 web (formulario emitir factura, validación en UI, vista JSON “DTE-01 · V2”).

**Estado:** ✅ **Cerrada para FE `01` v2** — borrador, previsualizar y Ajv v2; firma exige `version === 2` en tipo `01`.

---

## Fase 4 — Firma electrónica (JWS)

**Meta:** Documento firmado listo para transmisión.

| Entregable | Detalle |
|------------|---------|
| Firma JWS compacta RS512 | Librería `jose`; certificado de la org (cargado en Fase 1B) |
| Payload firmado | Guardar JSON firmado en `json_firmado` (JSONB) en tabla `Dte` |
| Estados | `FIRMADO` vs `BORRADOR`; no transmitir sin firma |

**Criterio de hecho:** firmar solo si el JSON ya pasó Ajv 2.0; JWS RS512 sobre el payload **v2**; verificación local de estructura JWS.

**Dependencia front:** Fase 3 web (el front fusiona emitir+firmar en la misma pantalla).

**Estado:** ✅ Firma JWS + revalidación Ajv v2 antes de firmar; metadata `firmaSimulada` / `isMockKey` expuesta al front.

---

## Fase 5 — Integración MH (Sistema de Transmisión 2.0): auth y recepción

**Meta:** **Primer sello de recepción real** en ambiente de pruebas (`00`) para un DTE **FE v2** firmado.

| Entregable | Detalle |
|------------|---------|
| Cliente MH | `POST /seguridad/auth` → JWT; persistir token en **Postgres** con `expires_at` |
| Estrategia de token | **Lazy refresh**: antes de cada transmisión, verificar `expires_at < now()`; si expiró, solicitar nuevo token y guardarlo. Sin cron ni worker. |
| Recepción unitaria | `POST /fesv/recepciondte` con cuerpo según **`BODY_RECEPCION_DTE.json`** (DTE firmado JWS) |
| Mapeo respuesta | `selloRecibido`, `codigoGeneracion`, `fhProcesamiento`, `descripcionMsg`, `observaciones`, códigos MH |
| Persistencia | Estado según MH (**PROCESADO** / RECHAZADO / OBSERVADO); respuesta cruda en `respuesta_mh`; dejar de usar sello **simulado** en producción de la API |
| Reintentos | Política MH: consultar antes de reenviar; límite de reintentos documentado |
| Idempotencia | Mismo documento no debe duplicar transmisión exitosa |
| **Test e2e** | Al menos 1 test que cubra: crear borrador → firmar → transmitir → verificar sello almacenado |

**Criterio de hecho:** al menos **una FE `01` con `identificacion.version: 2`** procesada en `apitest.dtes.mh.gob.sv` con **sello real** almacenado y consultable.

**Dependencia front:** Fase 5 web (transmitir, spinner, resultado éxito/error con mensaje MH).

**Estado:** ✅ Implementado (`mh-auth`, `mh-recepcion`, `MH_TRANSMISSION_ENABLED`). Pendiente **operativo:** primer sello documentado en `HOMOLOGACION_FE_00.md`. Consulta MH sigue en Fase 6.

---

## Fase 6 — Consulta, PDF y QR

**Meta:** Operación diaria post-emisión usable por el negocio.

| Entregable | Detalle |
|------------|---------|
| Consulta DTE | `POST /fesv/recepcion/consultadte` (sincronizar estado si hace falta) |
| Representación gráfica | HTML/PDF con datos del DTE + **QR** enlace consulta pública MH |
| Almacenamiento | PDF en object storage o filesystem; URL firmada o servido por API |
| Listado y detalle | Filtros por fecha, estado, receptor, `codigoGeneracion` |
| **Test e2e** | Test que valide generación de PDF y que QR apunte a URL correcta |

**Criterio de hecho:** PDF descargable; QR escaneable hacia consulta pública; listado paginado.

**Dependencia front:** Fase 6 web (listado, detalle, descarga PDF, vista previa).

---

## Fase 7 — CCF `03` (schema v4) y ampliación de tipos

**Meta:** Segundo tipo documental crítico para muchos negocios bajo **Normativa 2.0**.

| Entregable | Detalle |
|------------|---------|
| CCF `03` | Armado con `identificacion.version: **4**`, validación `DTE-CCFE-v4.json`, firma, transmisión test |
| Ajustes receptor | Reglas específicas crédito fiscal |
| Misma tubería | Reutilizar firma + MH + PDF |
| **Test e2e** | Test de regresión: transmitir `01` y `03` en la misma suite |

**Criterio de hecho:** CCF aceptado en ambiente `00`.

**Dependencia front:** selector tipo documento + formularios CCF.

---

## Fase 8 — Notas de crédito (v4), invalidación (v3) y eventos

**Meta:** Corregir el ciclo de vida fiscal de documentos ya sellados según **esquemas de eventos 2.0**.

| Entregable | Detalle |
|------------|---------|
| NC `05` / ND `06` | `identificacion.version: **4**`; schemas `DTE-NCE-v4.json` / `DTE-NDE-v4.json`; vínculo al DTE relacionado |
| Invalidación | Transmisión evento **`EVT-INVALIDACION-v3.json`** con `BODY_EVT_INVALIDACION.json` (no solo UPDATE local) |
| Consulta post-evento | Estado invalidado visible en API y consulta MH |
| **Test e2e** | Crear DTE → invalidar → verificar estado `INVALIDADO` en BD y MH |

**Criterio de hecho:** invalidar un DTE de prueba y verificar estado en MH/consulta.

**Dependencia front:** flujos NC e invalidación con confirmaciones.

---

## Fase 9 — Contingencia MH (v4), retorno y robustez operativa

**Meta:** Cumplir escenarios de desconexión y recuperación del **Manual Sistema de Transmisión 2.0**.

| Entregable | Detalle |
|------------|---------|
| Evento contingencia | **`EVT-CONTINGENCIA-v4.json`**; transmisión y recuperación según manual |
| Evento retorno (si aplica al negocio) | `EVT-RETORNO-v1.json` — solo con autorización MH |
| Operaciones especiales (opcional) | `EVT-OPERACIONES-ESPECIALES-v1.json` |
| Reintentos / contingencia | Lógica en API (consultar DTE, reintentar 1–2 veces); **sin colas** a este volumen |
| Lotes (opcional) | `recepcionlote` solo si en el futuro el volumen lo exige (**no** en taller referencia) |
| Observabilidad | Logs estructurados, alertas en rechazos MH frecuentes |

**Nota:** esta fase es independiente de la Fase 9 del front (PWA), que solo requiere API estable (Fase 6+).

**Criterio de hecho:** simular fallo de red → contingencia → recuperación documentada en pruebas.

**Dependencia front:** indicadores "pendiente de transmisión" / modo contingencia.

---

## Fase 10 — Producción (`01`)

**Meta:** Pasar de pruebas a emisión con valor legal.

| Entregable | Detalle |
|------------|---------|
| Cambio de ambiente | Config prod, credenciales prod, certificado prod |
| Checklist go-live | Correlativos, backup, rotación secretos, límites MH |
| Sujeto excluido `14` u otros | Según necesidad del primer cliente |

**Criterio de hecho:** **un DTE en producción** aceptado con sello, con trazabilidad y PDF.

**Dependencia front:** selector ambiente solo admin; advertencias visuales en prod.

---

## Orden recomendado (resumen)

```
0 Fundación → 1A Auth/Tenant → 1B Emisor/Crypto → 2 Catálogos/Correlativos
→ 3 JSON v2 + Ajv ★ → 4 Firma → 5 MH recepción real ★ → 6 PDF/QR
→ 7 CCF v4 → 8 NC v4 / Invalidación v3 → 9 Contingencia v4 → 10 Producción
```

**Hito principal del proyecto:** fin de **Fase 5** (sello **real** en test con **FE v2**). **Producto mínimo usable:** fin de **Fase 6**.

**Hito normativo:** cierre de **Fase 3** (100 % Ajv v2) es prerrequisito obligatorio de Fase 5.

---

## Fuera de alcance (hasta nuevo aviso)

- Módulo taller (OT, vehículos, fotos)
- Integraciones POS / e-commerce
- Facturación sin conexión que no siga normativa MH

---

## Referencias técnicas (Normativa 2.0)

- Normativa, manual y zip de schemas: [factura.gob.sv](https://www.factura.gob.sv) → *Documentos técnicos*
- Esquemas renombrados (comunidad): [herson/dte-json-schemas](https://github.com/herson/dte-json-schemas) — usar fila **v2.0** de su tabla
- API Sistema de Transmisión: `https://apitest.dtes.mh.gob.sv` (test) · `https://api.dtes.mh.gob.sv` (prod) — rutas exactas en manual 2.0
- Consulta pública QR: `https://admin.factura.gob.sv/consultaPublica?...`
- Plazo de adaptación al ST 2.0: confirmar en comunicados MH (referencia habitual: **1 dic 2026** para emisores en Sistema de Transmisión; verificar siempre en fuente oficial)
