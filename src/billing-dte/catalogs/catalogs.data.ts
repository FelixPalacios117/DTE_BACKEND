export interface CatalogItem {
  codigo: string;
  valores?: string;
  descripcion: string;
  departamentoId?: string;
  municipioId?: string;
}

// ==========================================
// CAT-001: Ambiente de Destino
// ==========================================
export const CATALOG_001_AMBIENTE: CatalogItem[] = [
  { codigo: '00', descripcion: 'Pruebas / Sandbox' },
  { codigo: '01', descripcion: 'Producción' },
];

// ==========================================
// CAT-002: Tipo de Documento Tributario Electrónico (DTE)
// ==========================================
export const CATALOG_002_TIPO_DTE: CatalogItem[] = [
  { codigo: '01', descripcion: 'Factura Electrónica (FE)' },
  { codigo: '03', descripcion: 'Comprobante de Crédito Fiscal (CCF)' },
  { codigo: '05', descripcion: 'Nota de Crédito (NC)' },
  { codigo: '06', descripcion: 'Nota de Débito (ND)' },
  { codigo: '07', descripcion: 'Comprobante de Retención (CR)' },
  { codigo: '08', descripcion: 'Comprobante de Liquidación (CL)' },
  { codigo: '11', descripcion: 'Factura de Exportación (FEX)' },
  { codigo: '14', descripcion: 'Factura de Sujeto Excluido (FSE)' },
  { codigo: '15', descripcion: 'Comprobante de Donación (CD)' },
];

// Legacy alias para retrocompatibilidad
export const CATALOG_003_TIPO_DTE = CATALOG_002_TIPO_DTE;

// ==========================================
// CAT-009: Tipo de Establecimiento
// ==========================================
export const CATALOG_009_TIPO_ESTABLECIMIENTO: CatalogItem[] = [
  { codigo: '01', descripcion: 'Casa Matriz' },
  { codigo: '02', descripcion: 'Sucursal / Agencia' },
  { codigo: '04', descripcion: 'Bodega' },
  { codigo: '07', descripcion: 'Predio / Patio' },
  { codigo: '20', descripcion: 'Otro' },
];

// Legacy alias
export const CATALOG_022_TIPO_ESTABLECIMIENTO =
  CATALOG_009_TIPO_ESTABLECIMIENTO;

// ==========================================
// CAT-011: Tipos de Ítem (Bienes o Servicios)
// ==========================================
export const CATALOG_011_TIPOS_ITEM: CatalogItem[] = [
  { codigo: '1', descripcion: 'Bienes (Productos / Repuestos)' },
  { codigo: '2', descripcion: 'Servicios (Mano de obra / Reparaciones)' },
  { codigo: '3', descripcion: 'Ambos (Bienes y Servicios)' },
  { codigo: '4', descripcion: 'Otros' },
];

// ==========================================
// CAT-012: Departamentos de El Salvador
// ==========================================
export const CATALOG_012_DEPARTAMENTOS: CatalogItem[] = [
  { codigo: '01', descripcion: 'Ahuachapán' },
  { codigo: '02', descripcion: 'Santa Ana' },
  { codigo: '03', descripcion: 'Sonsonate' },
  { codigo: '04', descripcion: 'Chalatenango' },
  { codigo: '05', descripcion: 'La Libertad' },
  { codigo: '06', descripcion: 'San Salvador' },
  { codigo: '07', descripcion: 'Cuscatlán' },
  { codigo: '08', descripcion: 'La Paz' },
  { codigo: '09', descripcion: 'Cabañas' },
  { codigo: '10', descripcion: 'San Vicente' },
  { codigo: '11', descripcion: 'Usulután' },
  { codigo: '12', descripcion: 'San Miguel' },
  { codigo: '13', descripcion: 'Morazán' },
  { codigo: '14', descripcion: 'La Unión' },
];

// Legacy alias
export const CATALOG_011_DEPARTAMENTOS = CATALOG_012_DEPARTAMENTOS;

// ==========================================
// Municipios de El Salvador (44 Municipios según Ley de Reestructuración)
// ==========================================
export const CATALOG_012_MUNICIPIOS: CatalogItem[] = [
  // 01 - Ahuachapán
  { codigo: '01', descripcion: 'Ahuachapán Norte', departamentoId: '01' },
  { codigo: '02', descripcion: 'Ahuachapán Centro', departamentoId: '01' },
  { codigo: '03', descripcion: 'Ahuachapán Sur', departamentoId: '01' },

  // 02 - Santa Ana
  { codigo: '14', descripcion: 'Santa Ana Centro', departamentoId: '02' },
  { codigo: '15', descripcion: 'Santa Ana Norte', departamentoId: '02' },
  { codigo: '16', descripcion: 'Santa Ana Este', departamentoId: '02' },
  { codigo: '17', descripcion: 'Santa Ana Oeste', departamentoId: '02' },

  // 03 - Sonsonate
  { codigo: '17', descripcion: 'Sonsonate Centro', departamentoId: '03' },
  { codigo: '18', descripcion: 'Sonsonate Norte', departamentoId: '03' },
  { codigo: '19', descripcion: 'Sonsonate Este', departamentoId: '03' },
  { codigo: '20', descripcion: 'Sonsonate Oeste', departamentoId: '03' },

  // 04 - Chalatenango
  { codigo: '01', descripcion: 'Chalatenango Norte', departamentoId: '04' },
  { codigo: '02', descripcion: 'Chalatenango Centro', departamentoId: '04' },
  { codigo: '03', descripcion: 'Chalatenango Sur', departamentoId: '04' },

  // 05 - La Libertad
  { codigo: '23', descripcion: 'La Libertad Centro', departamentoId: '05' },
  { codigo: '24', descripcion: 'La Libertad Norte', departamentoId: '05' },
  {
    codigo: '25',
    descripcion: 'La Libertad Sur (Santa Tecla)',
    departamentoId: '05',
  },
  { codigo: '26', descripcion: 'La Libertad Oeste', departamentoId: '05' },
  { codigo: '27', descripcion: 'La Libertad Costa', departamentoId: '05' },
  { codigo: '28', descripcion: 'La Libertad Este', departamentoId: '05' },

  // 06 - San Salvador
  { codigo: '14', descripcion: 'San Salvador Centro', departamentoId: '06' },
  { codigo: '15', descripcion: 'San Salvador Este', departamentoId: '06' },
  { codigo: '16', descripcion: 'San Salvador Oeste', departamentoId: '06' },
  { codigo: '17', descripcion: 'San Salvador Norte', departamentoId: '06' },
  { codigo: '18', descripcion: 'San Salvador Sur', departamentoId: '06' },

  // 07 - Cuscatlán
  { codigo: '01', descripcion: 'Cuscatlán Norte', departamentoId: '07' },
  { codigo: '02', descripcion: 'Cuscatlán Sur', departamentoId: '07' },

  // 08 - La Paz
  { codigo: '01', descripcion: 'La Paz Oeste', departamentoId: '08' },
  { codigo: '02', descripcion: 'La Paz Centro', departamentoId: '08' },
  { codigo: '03', descripcion: 'La Paz Este', departamentoId: '08' },

  // 09 - Cabañas
  { codigo: '01', descripcion: 'Cabañas Este', departamentoId: '09' },
  { codigo: '02', descripcion: 'Cabañas Oeste', departamentoId: '09' },

  // 10 - San Vicente
  { codigo: '01', descripcion: 'San Vicente Norte', departamentoId: '10' },
  { codigo: '02', descripcion: 'San Vicente Sur', departamentoId: '10' },

  // 11 - Usulután
  { codigo: '01', descripcion: 'Usulután Norte', departamentoId: '11' },
  { codigo: '02', descripcion: 'Usulután Este', departamentoId: '11' },
  { codigo: '03', descripcion: 'Usulután Oeste', departamentoId: '11' },

  // 12 - San Miguel
  { codigo: '21', descripcion: 'San Miguel Centro', departamentoId: '12' },
  { codigo: '22', descripcion: 'San Miguel Norte', departamentoId: '12' },
  { codigo: '23', descripcion: 'San Miguel Oeste', departamentoId: '12' },

  // 13 - Morazán
  { codigo: '01', descripcion: 'Morazán Norte', departamentoId: '13' },
  { codigo: '02', descripcion: 'Morazán Sur', departamentoId: '13' },

  // 14 - La Unión
  { codigo: '01', descripcion: 'La Unión Norte', departamentoId: '14' },
  { codigo: '02', descripcion: 'La Unión Sur', departamentoId: '14' },
];

// ==========================================
// CAT-013: Distritos de El Salvador (Normativa 2.0)
// ==========================================
export const CATALOG_013_DISTRITOS: CatalogItem[] = [
  // San Salvador Centro (14)
  {
    codigo: '01',
    descripcion: 'San Salvador',
    departamentoId: '06',
    municipioId: '14',
  },
  {
    codigo: '02',
    descripcion: 'Mejicanos',
    departamentoId: '06',
    municipioId: '14',
  },
  {
    codigo: '03',
    descripcion: 'Ayutuxtepeque',
    departamentoId: '06',
    municipioId: '14',
  },
  {
    codigo: '04',
    descripcion: 'Cuscatancingo',
    departamentoId: '06',
    municipioId: '14',
  },
  {
    codigo: '05',
    descripcion: 'Ciudad Delgado',
    departamentoId: '06',
    municipioId: '14',
  },

  // San Salvador Este (15)
  {
    codigo: '01',
    descripcion: 'Ilopango',
    departamentoId: '06',
    municipioId: '15',
  },
  {
    codigo: '02',
    descripcion: 'San Martín',
    departamentoId: '06',
    municipioId: '15',
  },
  {
    codigo: '03',
    descripcion: 'Soyapango',
    departamentoId: '06',
    municipioId: '15',
  },
  {
    codigo: '04',
    descripcion: 'Tonacatepeque',
    departamentoId: '06',
    municipioId: '15',
  },

  // San Salvador Oeste (16)
  {
    codigo: '01',
    descripcion: 'Apopa',
    departamentoId: '06',
    municipioId: '16',
  },
  {
    codigo: '02',
    descripcion: 'Nejapa',
    departamentoId: '06',
    municipioId: '16',
  },

  // San Salvador Norte (17)
  {
    codigo: '01',
    descripcion: 'Aguilares',
    departamentoId: '06',
    municipioId: '17',
  },
  {
    codigo: '02',
    descripcion: 'El Paisnal',
    departamentoId: '06',
    municipioId: '17',
  },
  {
    codigo: '03',
    descripcion: 'Guazapa',
    departamentoId: '06',
    municipioId: '17',
  },

  // San Salvador Sur (18)
  {
    codigo: '01',
    descripcion: 'Panchimalco',
    departamentoId: '06',
    municipioId: '18',
  },
  {
    codigo: '02',
    descripcion: 'Rosario de Mora',
    departamentoId: '06',
    municipioId: '18',
  },
  {
    codigo: '03',
    descripcion: 'San Marcos',
    departamentoId: '06',
    municipioId: '18',
  },
  {
    codigo: '04',
    descripcion: 'Santo Tomás',
    departamentoId: '06',
    municipioId: '18',
  },
  {
    codigo: '05',
    descripcion: 'Santiago Texacuangos',
    departamentoId: '06',
    municipioId: '18',
  },

  // La Libertad Sur (25)
  {
    codigo: '01',
    descripcion: 'Santa Tecla',
    departamentoId: '05',
    municipioId: '25',
  },
  {
    codigo: '02',
    descripcion: 'Comasagua',
    departamentoId: '05',
    municipioId: '25',
  },

  // La Libertad Centro (23)
  {
    codigo: '01',
    descripcion: 'San Juan Opico',
    departamentoId: '05',
    municipioId: '23',
  },
  {
    codigo: '02',
    descripcion: 'Ciudad Arce',
    departamentoId: '05',
    municipioId: '23',
  },

  // Santa Ana Centro (14)
  {
    codigo: '01',
    descripcion: 'Santa Ana',
    departamentoId: '02',
    municipioId: '14',
  },

  // Sonsonate Centro (17)
  {
    codigo: '01',
    descripcion: 'Sonsonate',
    departamentoId: '03',
    municipioId: '17',
  },

  // San Miguel Centro (21)
  {
    codigo: '01',
    descripcion: 'San Miguel',
    departamentoId: '12',
    municipioId: '21',
  },
];

// ==========================================
// CAT-014: Unidades de Medida
// ==========================================
export const CATALOG_014_UNIDADES_MEDIDA: CatalogItem[] = [
  { codigo: '59', descripcion: 'Unidad (Unid)' },
  { codigo: '99', descripcion: 'Servicio / No Aplica' },
  { codigo: '23', descripcion: 'Gramo (g)' },
  { codigo: '58', descripcion: 'Kilogramo (kg)' },
  { codigo: '14', descripcion: 'Libra (lb)' },
  { codigo: '20', descripcion: 'Litro (L)' },
  { codigo: '22', descripcion: 'Galón (gal)' },
  { codigo: '34', descripcion: 'Metro (m)' },
  { codigo: '18', descripcion: 'Juego / Kit' },
  { codigo: '49', descripcion: 'Par' },
  { codigo: '44', descripcion: 'Pieza' },
  { codigo: '37', descripcion: 'Hora (Mano de obra)' },
  { codigo: '42', descripcion: 'Quintal (qq)' },
];

// ==========================================
// CAT-015: Códigos de Tributos
// ==========================================
export const CATALOG_015_TRIBUTOS: CatalogItem[] = [
  { codigo: '20', descripcion: 'Impuesto al Valor Agregado 13% (IVA)' },
  {
    codigo: 'C3',
    descripcion: 'Fondo de Conservación Vial (FOVIAL $0.20/gal)',
  },
  {
    codigo: 'D1',
    descripcion: 'Impuesto Especial a los Combustibles (COTRANS $0.10/gal)',
  },
  { codigo: '59', descripcion: 'Turismo 5% (Alojamiento)' },
  { codigo: 'D5', descripcion: 'Bebidas Alcohólicas Ad-valorem' },
];

// Legacy alias
export const CATALOG_017_TRIBUTOS = CATALOG_015_TRIBUTOS;

// ==========================================
// CAT-016: Condición de la Operación
// ==========================================
export const CATALOG_016_CONDICION_OPERACION: CatalogItem[] = [
  { codigo: '1', descripcion: 'Contado' },
  { codigo: '2', descripcion: 'Crédito' },
  { codigo: '3', descripcion: 'Otro' },
];

// Legacy alias
export const CATALOG_015_CONDICION_OPERACION = CATALOG_016_CONDICION_OPERACION;

// ==========================================
// CAT-017: Formas de Pago
// ==========================================
export const CATALOG_017_FORMAS_PAGO: CatalogItem[] = [
  { codigo: '01', descripcion: 'Billetes y monedas (Efectivo)' },
  { codigo: '02', descripcion: 'Tarjeta Débito' },
  { codigo: '03', descripcion: 'Tarjeta Crédito' },
  { codigo: '04', descripcion: 'Cheque' },
  { codigo: '05', descripcion: 'Transferencia / Depósito bancario' },
  { codigo: '06', descripcion: 'Vale o Cupón' },
  { codigo: '08', descripcion: 'Dinero electrónico' },
  { codigo: '09', descripcion: 'Monedero electrónico' },
  { codigo: '10', descripcion: 'Criptomoneda' },
  { codigo: '99', descripcion: 'Otros' },
];

// Legacy alias
export const CATALOG_016_FORMAS_PAGO = CATALOG_017_FORMAS_PAGO;

// ==========================================
// CAT-019: Actividades Económicas (Comunes)
// ==========================================
export const CATALOG_019_ACTIVIDADES_ECONOMICAS: CatalogItem[] = [
  {
    codigo: '45201',
    descripcion: 'Mantenimiento y reparación de vehículos automotores',
  },
  {
    codigo: '45300',
    descripcion:
      'Venta de partes, piezas y accesorios para vehículos automotores',
  },
  { codigo: '45100', descripcion: 'Venta de vehículos automotores' },
  {
    codigo: '47190',
    descripcion: 'Venta al por menor en comercios no especializados',
  },
  {
    codigo: '62020',
    descripcion:
      'Consultoría informática y gestión de instalaciones informáticas',
  },
  {
    codigo: '69200',
    descripcion: 'Actividades de contabilidad, teneduría de libros y auditoría',
  },
  { codigo: '71100', descripcion: 'Actividades de arquitectura e ingeniería' },
  { codigo: '86100', descripcion: 'Actividades de hospitales' },
  { codigo: '99000', descripcion: 'Otras actividades de servicios' },
];

// ==========================================
// CAT-022: Tipo de Documento de Identificación del Receptor
// ==========================================
export const CATALOG_022_TIPO_DOCUMENTO: CatalogItem[] = [
  { codigo: '13', descripcion: 'DUI (Documento Único de Identidad)' },
  { codigo: '36', descripcion: 'NIT (Número de Identificación Tributaria)' },
  { codigo: '03', descripcion: 'Pasaporte' },
  { codigo: '02', descripcion: 'Carnet de Residente' },
  { codigo: '37', descripcion: 'Otro documento de identificación' },
];

// Legacy alias
export const CATALOG_002_TIPO_DOCUMENTO = CATALOG_022_TIPO_DOCUMENTO;
