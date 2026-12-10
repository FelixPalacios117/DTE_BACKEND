export interface DteIdentificacion {
  version: number;
  ambiente: string; // "00" Pruebas, "01" Producción
  tipoDte: string; // "01" Factura
  numeroControl: string; // DTE-01-00010001-000000000000001
  codigoGeneracion: string; // UUID v4 en mayúsculas
  tipoModelo: number; // 1 Previo
  tipoOperacion: number; // 1 Transmisión normal
  fecEmi: string; // YYYY-MM-DD
  horEmi: string; // HH:mm:ss
  tipoMoneda: string; // "USD"
  tipoContingencia?: number | null;
  motivoContin?: string | null;
}

export interface DteEmisorDireccion {
  departamento: string;
  municipio: string;
  distrito: string;
  complemento: string;
}

export interface DteEmisor {
  nit: string;
  nrc: string;
  nombre: string;
  codActividad: string;
  descActividad: string;
  nombreComercial?: string | null;
  tipoEstablecimiento: string;
  direccion: DteEmisorDireccion;
  telefono: string;
  correo: string;
  codEstableMH?: string | null;
  codEstable?: string | null;
  codPuntoVentaMH?: string | null;
  codPuntoVenta?: string | null;
}

export interface DteReceptorDireccion {
  departamento: string;
  municipio: string;
  distrito: string;
  complemento: string;
}

export interface DteReceptor {
  tipoDocumento: string | null;
  numDocumento: string | null;
  nrc?: string | null;
  nombre: string;
  nombreComercial?: string | null;
  codActividad?: string | null;
  descActividad?: string | null;
  direccion?: DteReceptorDireccion | null;
  telefono?: string | null;
  correo?: string | null;
}

export interface DteItem {
  numItem: number;
  tipoItem: number; // 1 Bienes, 2 Servicios
  numeroDocumento?: string | null;
  cantidad: number;
  codigo?: string | null;
  codTributo?: string | null;
  uniMedida: number; // CAT-014 (59=Unidad, 99=Servicio)
  descripcion: string;
  precioUni: number; // Con IVA incluido en Factura 01
  montoDescu: number;
  ventaNoSuj: number;
  ventaExenta: number;
  ventaGravada: number;
  tributos?: string[] | null;
  psv: number;
  noGravado: number;
  ivaItem: number;
}

export interface DtePago {
  codigo: string; // CAT-016 (01=Efectivo, 02=Tarjeta Débito, 03=Tarjeta Crédito, 05=Transferencia)
  montoPago: number;
  referencia?: string | null;
  plazo?: string | null;
  periodo?: number | null;
}

export interface DteTributoResumen {
  codigo: string;
  descripcion: string;
  valor: number;
}

export interface DteResumen {
  totalNoSuj: number;
  totalExenta: number;
  totalGravada: number;
  subTotalVentas: number;
  descuNoSuj: number;
  descuExenta: number;
  descuGravada: number;
  porcentajeDescuento: number;
  totalDescu: number;
  tributos?: DteTributoResumen[] | null;
  subTotal: number;
  iva13?: number;
  totalIva: number;
  ivaRete1: number;
  reteRenta: number;
  montoTotalOperacion: number;
  totalNoGravado: number;
  totalPagar: number;
  totalLetras: string;
  saldoFavor: number;
  condicionOperacion: number; // CAT-015 (1=Contado, 2=Crédito)
  pagos?: DtePago[] | null;
  numPagoElectronico?: string | null;
}

export interface Dte01FacturaJson {
  identificacion: DteIdentificacion;
  documentoRelacionado?: null;
  emisor: DteEmisor;
  receptor: DteReceptor;
  otrosDocumentos?: null;
  ventaTercero?: null;
  cuerpoDocumento: DteItem[];
  resumen: DteResumen;
  extension?: null;
  apendice?: Array<{
    campo: string;
    etiqueta: string;
    valor: string;
  }> | null;
}
