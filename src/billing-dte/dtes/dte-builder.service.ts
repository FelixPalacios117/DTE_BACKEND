import { BadRequestException, Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { CreateDteBorradorDto } from './dto/create-dte-borrador.dto';
import {
  Dte01FacturaJson,
  DteItem,
  DtePago,
  DteReceptor,
} from './interfaces/dte-01-factura.interface';
import { numeroALetrasDte } from './utils/number-to-words';
import { DteValidatorService } from './validator/dte-validator.service';

@Injectable()
export class DteBuilderService {
  constructor(private readonly dteValidatorService: DteValidatorService) {}
  /**
   * Redondeo normativo a 2 decimales para montos fiscales del MH
   */
  private round2(num: number): number {
    return Math.round((num + Number.EPSILON) * 100) / 100;
  }

  /**
   * Construye el JSON oficial del DTE Factura Electrónica (código 01)
   */
  buildFactura01Json(params: {
    dto: CreateDteBorradorDto;
    emisor: any;
    numeroControl: string;
    codigoGeneracion?: string;
  }): Dte01FacturaJson {
    const { dto, emisor, numeroControl } = params;

    if (!emisor) {
      throw new BadRequestException(
        'La organización no tiene configurado un perfil de emisor fiscal.',
      );
    }

    const codigoGeneracion = (
      params.codigoGeneracion || crypto.randomUUID()
    ).toUpperCase();

    // Fecha y hora oficial de El Salvador (UTC-6)
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/El_Salvador',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());
    const pick = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? '00';
    const hour = pick('hour') === '24' ? '00' : pick('hour');
    const fecEmi = `${pick('year')}-${pick('month')}-${pick('day')}`;
    const horEmi = `${hour}:${pick('minute')}:${pick('second')}`;

    // 1. Identificación (Normativa 2.0: version = 2)
    const identificacion = {
      version: 2,
      ambiente: emisor.ambiente || '00',
      tipoDte: '01',
      numeroControl,
      codigoGeneracion,
      tipoModelo: 1, // Previo
      tipoOperacion: 1, // Normal
      fecEmi,
      horEmi,
      tipoMoneda: 'USD',
      tipoContingencia: null,
      motivoContin: null,
    };

    // 2. Emisor
    const cleanNit = emisor.nit ? emisor.nit.replace(/-/g, '').trim() : '';
    const cleanNrc = emisor.nrc ? emisor.nrc.replace(/-/g, '').trim() : '';

    const dteEmisor = {
      nit: cleanNit,
      nrc: cleanNrc,
      nombre: emisor.nombre,
      codActividad: emisor.codActividad,
      descActividad: emisor.descActividad,
      nombreComercial: emisor.nombreComercial || null,
      tipoEstablecimiento: emisor.tipoEstablecimiento || '01',
      direccion: {
        departamento: emisor.direccionDepartamento || '06',
        municipio: emisor.direccionMunicipio || '14',
        distrito: emisor.direccionDistrito || '01',
        complemento: emisor.direccionComplemento || 'San Salvador',
      },
      telefono: emisor.telefono,
      correo: emisor.correo,
      codEstableMH: null,
      codEstable: null,
      codPuntoVentaMH: null,
      codPuntoVenta: null,
    };

    // 3. Receptor
    const recDto = dto.receptor || ({} as any);
    const cleanRecDoc = recDto.numDocumento
      ? recDto.numDocumento.replace(/-/g, '').trim()
      : null;
    const cleanRecNrc = recDto.nrc ? recDto.nrc.replace(/-/g, '').trim() : null;

    let receptorDireccion = null;
    if (recDto.direccion && typeof recDto.direccion === 'object') {
      const comp = (recDto.direccion.complemento || '').trim();
      if (comp.length > 0) {
        receptorDireccion = {
          departamento: recDto.direccion.departamento || '06',
          municipio: recDto.direccion.municipio || '14',
          distrito:
            recDto.direccion.distrito || recDto.direccionDistrito || '01',
          complemento: comp,
        };
      }
    } else if (recDto.direccionDepartamento && recDto.direccionMunicipio) {
      const comp = (recDto.direccionComplemento || '').trim();
      if (comp.length > 0) {
        receptorDireccion = {
          departamento: recDto.direccionDepartamento,
          municipio: recDto.direccionMunicipio,
          distrito: recDto.direccionDistrito || '01',
          complemento: comp,
        };
      }
    }

    const receptor: DteReceptor = {
      tipoDocumento: cleanRecDoc ? recDto.tipoDocumento || '13' : null,
      numDocumento: cleanRecDoc || null,
      nrc: cleanRecNrc || null,
      nombre: recDto.nombre?.trim() || 'CONSUMIDOR FINAL',
      nombreComercial: recDto.nombreComercial?.trim() || null,
      codActividad: recDto.codActividad?.trim() || null,
      descActividad: recDto.descActividad?.trim() || null,
      direccion: receptorDireccion,
      telefono: recDto.telefono?.trim() || null,
      correo: recDto.correo?.trim().toLowerCase() || null,
    };

    // 4. Cuerpo del documento (ítems)
    let totalGravada = 0;
    let totalExenta = 0;
    let totalNoSuj = 0;
    let descuGravada = 0;
    let descuExenta = 0;
    let descuNoSuj = 0;
    let totalIva = 0;

    const cuerpoDocumento: DteItem[] = dto.items.map((item, index) => {
      const cantidad = item.cantidad;
      const precioUni = this.round2(Number(item.precioUni || 0));
      const montoDescu = this.round2(item.montoDescu || 0);

      let tipoVenta = item.tipoVenta || 'GRAVADA';
      if (item.esExenta) tipoVenta = 'EXENTA';
      if (item.esNoSujeta) tipoVenta = 'NO_SUJETA';

      const subtotal = this.round2(cantidad * precioUni);
      const safeDescu = Math.min(montoDescu, subtotal);

      let ventaGravada = 0;
      let ventaExenta = 0;
      let ventaNoSuj = 0;
      let ivaItem = 0;

      if (tipoVenta === 'GRAVADA') {
        ventaGravada = this.round2(subtotal - safeDescu);
        // En Factura 01 el precio unitario a consumidor final incluye el 13% de IVA
        ivaItem =
          ventaGravada > 0
            ? this.round2(ventaGravada - ventaGravada / 1.13)
            : 0;
        totalGravada += ventaGravada;
        descuGravada += safeDescu;
      } else if (tipoVenta === 'EXENTA') {
        ventaExenta = this.round2(subtotal - safeDescu);
        totalExenta += ventaExenta;
        descuExenta += safeDescu;
      } else {
        ventaNoSuj = this.round2(subtotal - safeDescu);
        totalNoSuj += ventaNoSuj;
        descuNoSuj += safeDescu;
      }

      totalIva += ivaItem;

      const tipoItemNum = item.tipoItem ? Number(item.tipoItem) : 1;
      const uniMedidaNum = item.uniMedida ? Number(item.uniMedida) : 59;

      return {
        numItem: index + 1,
        tipoItem: isNaN(tipoItemNum) ? 1 : tipoItemNum,
        numeroDocumento: null,
        cantidad,
        codigo: item.codigo || null,
        codTributo: null,
        uniMedida: isNaN(uniMedidaNum) ? 59 : uniMedidaNum,
        descripcion: (item.descripcion || '').trim(),
        precioUni,
        montoDescu: safeDescu,
        ventaNoSuj,
        ventaExenta,
        ventaGravada,
        tributos: null,
        psv: 0,
        noGravado: 0,
        ivaItem,
      };
    });

    totalGravada = this.round2(totalGravada);
    totalExenta = this.round2(totalExenta);
    totalNoSuj = this.round2(totalNoSuj);
    descuGravada = this.round2(descuGravada);
    descuExenta = this.round2(descuExenta);
    descuNoSuj = this.round2(descuNoSuj);
    const totalDescu = this.round2(descuGravada + descuExenta + descuNoSuj);
    totalIva = this.round2(totalIva);

    const subTotalVentas = this.round2(totalGravada + totalExenta + totalNoSuj);
    const subTotal = subTotalVentas;
    const totalPagar = subTotal;
    const totalLetras = numeroALetrasDte(totalPagar);

    const pagos: DtePago[] = [
      {
        codigo: dto.formaPago || '01',
        montoPago: totalPagar,
        referencia: null,
        plazo: null,
        periodo: null,
      },
    ];

    const condicionOpNum = dto.condicionOperacion
      ? Number(dto.condicionOperacion)
      : 1;

    // 5. Resumen
    const resumen = {
      totalNoSuj,
      totalExenta,
      totalGravada,
      subTotalVentas,
      descuNoSuj,
      descuExenta,
      descuGravada,
      porcentajeDescuento: 0,
      totalDescu,
      tributos: null,
      subTotal,
      iva13: totalIva,
      totalIva,
      ivaRete1: 0,
      reteRenta: 0,
      montoTotalOperacion: totalPagar,
      totalNoGravado: 0,
      totalPagar,
      totalLetras,
      saldoFavor: 0,
      condicionOperacion: isNaN(condicionOpNum) ? 1 : condicionOpNum,
      pagos,
      numPagoElectronico: dto.numPagoElectronico || null,
    };

    const apendice = dto.observaciones?.trim()
      ? [
          {
            campo: 'observaciones',
            etiqueta: 'Observaciones Generales',
            valor: dto.observaciones.trim(),
          },
        ]
      : null;

    return {
      identificacion,
      documentoRelacionado: null,
      emisor: dteEmisor,
      receptor,
      otrosDocumentos: null,
      ventaTercero: null,
      cuerpoDocumento,
      resumen,
      extension: null,
      apendice,
    };
  }

  /**
   * Valida que el JSON generado cumpla con el Schema Oficial Normativa 2.0 (DTE-FE-v2.json)
   */
  validateFactura01Json(json: Dte01FacturaJson): {
    valid: boolean;
    errors: string[];
    validationErrors: Array<{ path: string; message: string }>;
  } {
    const ajvResult = this.dteValidatorService.validate(
      json.identificacion.tipoDte,
      json.identificacion.version,
      json,
    );

    const validationErrors: Array<{ path: string; message: string }> =
      ajvResult.valid
        ? []
        : ajvResult.errors.map((e) => ({
            path: e.path || '/',
            message: e.message,
          }));

    // Reglas de negocio adicionales que el schema no cubre
    if (!json.identificacion.numeroControl) {
      validationErrors.push({
        path: '/identificacion/numeroControl',
        message: 'Falta el número de control',
      });
    }
    if (!json.identificacion.codigoGeneracion) {
      validationErrors.push({
        path: '/identificacion/codigoGeneracion',
        message: 'Falta el código de generación',
      });
    }
    if (!json.emisor.nit || !json.emisor.nrc) {
      validationErrors.push({
        path: '/emisor',
        message: 'El emisor debe tener NIT y NRC',
      });
    }
    if (!json.cuerpoDocumento || json.cuerpoDocumento.length === 0) {
      validationErrors.push({
        path: '/cuerpoDocumento',
        message: 'El cuerpo del documento no puede estar vacío',
      });
    }
    if (json.resumen.totalPagar <= 0) {
      validationErrors.push({
        path: '/resumen/totalPagar',
        message: 'El total a pagar debe ser mayor a 0',
      });
    }

    return {
      valid: validationErrors.length === 0,
      errors: validationErrors.map((e) =>
        e.path ? `${e.path}: ${e.message}` : e.message,
      ),
      validationErrors,
    };
  }

  /**
   * Construye el JSON oficial del Comprobante de Crédito Fiscal (código 03, versión 4 - Normativa 2.0)
   */
  buildCcf03Json(params: {
    dto: CreateDteBorradorDto;
    emisor: any;
    numeroControl: string;
    codigoGeneracion?: string;
  }): any {
    const { dto, emisor, numeroControl } = params;

    if (!emisor) {
      throw new BadRequestException(
        'La organización no tiene configurado un perfil de emisor fiscal.',
      );
    }

    const codigoGeneracion = (
      params.codigoGeneracion || crypto.randomUUID()
    ).toUpperCase();

    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/El_Salvador',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());
    const pick = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? '00';
    const hour = pick('hour') === '24' ? '00' : pick('hour');
    const fecEmi = `${pick('year')}-${pick('month')}-${pick('day')}`;
    const horEmi = `${hour}:${pick('minute')}:${pick('second')}`;

    const identificacion = {
      version: 4,
      ambiente: emisor.ambiente || '00',
      tipoDte: '03',
      numeroControl,
      codigoGeneracion,
      tipoModelo: 1,
      tipoOperacion: 1,
      fecEmi,
      horEmi,
      tipoMoneda: 'USD',
      tipoContingencia: null,
      motivoContin: null,
    };

    const cleanNit = emisor.nit ? emisor.nit.replace(/-/g, '').trim() : '';
    const cleanNrc = emisor.nrc ? emisor.nrc.replace(/-/g, '').trim() : '';

    const dteEmisor = {
      nit: cleanNit,
      nrc: cleanNrc,
      nombre: emisor.nombre,
      codActividad: emisor.codActividad,
      descActividad: emisor.descActividad,
      nombreComercial: emisor.nombreComercial || null,
      tipoEstablecimiento: emisor.tipoEstablecimiento || '01',
      direccion: {
        departamento: emisor.direccionDepartamento || '06',
        municipio: emisor.direccionMunicipio || '14',
        distrito: emisor.direccionDistrito || '01',
        complemento: emisor.direccionComplemento || '',
      },
      telefono: emisor.telefono || null,
      correo: emisor.correo,
      codEstableMH: emisor.codEstableMH || null,
      codEstable: emisor.codEstable || '0001',
      codPuntoVentaMH: emisor.codPuntoVentaMH || null,
      codPuntoVenta: emisor.codPuntoVenta || '0001',
    };

    const r = dto.receptor || {};
    const rNit = (r.numDocumento || '').replace(/-/g, '').trim();
    const rNrc = (r.nrc || '').replace(/-/g, '').trim();

    const receptor = {
      nit: rNit,
      nrc: rNrc,
      nombre: r.nombre || '',
      codActividad: r.codActividad || '45201',
      descActividad:
        r.descActividad ||
        'Mantenimiento y reparación de vehículos automotores',
      nombreComercial: r.nombreComercial || null,
      direccion: r.direccion
        ? {
            departamento: r.direccion.departamento || '06',
            municipio: r.direccion.municipio || '14',
            distrito: r.direccion.distrito || '01',
            complemento: r.direccion.complemento || '',
          }
        : {
            departamento: r.direccionDepartamento || '06',
            municipio: r.direccionMunicipio || '14',
            distrito: r.direccionDistrito || '01',
            complemento: r.direccionComplemento || '',
          },
      telefono: r.telefono || null,
      correo: r.correo || null,
    };

    let totalGravada = 0;
    let totalExenta = 0;
    const totalNoSuj = 0;
    let descuGravada = 0;
    let descuExenta = 0;
    const descuNoSuj = 0;

    const cuerpoDocumento = dto.items.map((item, index) => {
      const cantidad = Number(item.cantidad);
      const precioUni = this.round2(Number(item.precioUni));
      const montoDescuRaw = this.round2(Number(item.montoDescu || 0));
      const subtotalBruto = this.round2(cantidad * precioUni);
      const montoDescu = Math.min(montoDescuRaw, subtotalBruto);
      const subtotalNeto = this.round2(subtotalBruto - montoDescu);
      const tributos =
        item.tributos && item.tributos.length > 0 ? item.tributos : ['20'];
      const esGravado = tributos.includes('20');

      const ventaGravada = esGravado ? subtotalNeto : 0;
      const ventaExenta = !esGravado ? subtotalNeto : 0;

      totalGravada = this.round2(totalGravada + ventaGravada);
      totalExenta = this.round2(totalExenta + ventaExenta);
      if (esGravado) {
        descuGravada = this.round2(descuGravada + montoDescu);
      } else {
        descuExenta = this.round2(descuExenta + montoDescu);
      }

      return {
        numItem: index + 1,
        tipoItem: Number(item.tipoItem || 1),
        numeroDocumento: null,
        codigo: item.codigo || null,
        codTributo: null,
        descripcion: item.descripcion || '',
        cantidad,
        uniMedida: Number(item.uniMedida || 59),
        precioUni,
        montoDescu,
        ventaNoSuj: 0,
        ventaExenta,
        ventaGravada,
        tributos: esGravado ? ['20'] : null,
        psv: 0,
        noGravado: 0,
      };
    });

    const totalDescu = this.round2(descuGravada + descuExenta + descuNoSuj);
    const totalIva = this.round2(totalGravada * 0.13);
    const subTotalVentas = this.round2(totalGravada + totalExenta + totalNoSuj);
    const montoTotalOperacion = this.round2(subTotalVentas + totalIva);

    const resumen = {
      totalNoSuj,
      totalExenta,
      totalGravada,
      subTotalVentas,
      descuNoSuj,
      descuExenta,
      descuGravada,
      porcentajeDescuento: 0,
      totalDescu,
      tributos:
        totalIva > 0
          ? [
              {
                codigo: '20',
                descripcion: 'Impuesto al Valor Agregado 13%',
                valor: totalIva,
              },
            ]
          : null,
      subTotal: subTotalVentas,
      ivaPerci1: 0,
      ivaRete1: 0,
      reteRenta: 0,
      montoTotalOperacion,
      totalNoGravado: 0,
      totalPagar: montoTotalOperacion,
      totalLetras: numeroALetrasDte(montoTotalOperacion),
      saldoFavor: 0,
      condicionOperacion: Number(dto.condicionOperacion || 1),
      pagos: [
        {
          codigo: dto.formaPago || '01',
          montoPago: montoTotalOperacion,
          referencia: null,
          plazo: null,
          periodo: null,
        },
      ],
      numPagoElectronico: null,
    };

    const apendice = dto.observaciones
      ? [
          {
            campo: 'Observaciones',
            etiqueta: 'Notas',
            valor: dto.observaciones,
          },
        ]
      : null;

    return {
      identificacion,
      documentoRelacionado: null,
      emisor: dteEmisor,
      receptor,
      otrosDocumentos: null,
      ventaTercero: null,
      cuerpoDocumento,
      resumen,
      extension: null,
      apendice,
    };
  }

  /**
   * Valida reglas normativas para CCF (03, versión 4 - Normativa 2.0)
   */
  validateCcf03Json(json: any): {
    valid: boolean;
    errors: string[];
    validationErrors: Array<{ path: string; message: string }>;
  } {
    const validationErrors: Array<{ path: string; message: string }> = [];

    if (json?.identificacion?.tipoDte !== '03') {
      validationErrors.push({
        path: '/identificacion/tipoDte',
        message: 'El tipoDte debe ser 03 para Crédito Fiscal.',
      });
    }
    if (json?.identificacion?.version !== 4) {
      validationErrors.push({
        path: '/identificacion/version',
        message:
          'Normativa 2.0: Para CCF (03) la versión de schema debe ser 4.',
      });
    }
    if (!json?.receptor?.nit || !/^\d{9}$|^\d{14}$/.test(json.receptor.nit)) {
      validationErrors.push({
        path: '/receptor/nit',
        message: 'CCF (03) requiere NIT válido del receptor (9 o 14 dígitos).',
      });
    }
    if (!json?.receptor?.nrc || !/^\d{1,8}$/.test(json.receptor.nrc)) {
      validationErrors.push({
        path: '/receptor/nrc',
        message: 'CCF (03) requiere NRC válido del contribuyente receptor.',
      });
    }
    if (!json?.receptor?.nombre) {
      validationErrors.push({
        path: '/receptor/nombre',
        message: 'CCF (03) requiere razón social o nombre del receptor.',
      });
    }
    if (!json?.receptor?.direccion?.distrito) {
      validationErrors.push({
        path: '/receptor/direccion/distrito',
        message:
          'CCF (03) requiere distrito CAT-013 en la dirección del receptor.',
      });
    }
    if (!json?.cuerpoDocumento || json.cuerpoDocumento.length === 0) {
      validationErrors.push({
        path: '/cuerpoDocumento',
        message: 'El cuerpo del documento no puede estar vacío.',
      });
    }
    if ((json?.resumen?.totalPagar ?? 0) <= 0) {
      validationErrors.push({
        path: '/resumen/totalPagar',
        message: 'El total a pagar debe ser mayor a 0.',
      });
    }

    return {
      valid: validationErrors.length === 0,
      errors: validationErrors.map((e) =>
        e.path ? `${e.path}: ${e.message}` : e.message,
      ),
      validationErrors,
    };
  }

  /**
   * Construye el JSON oficial de Nota de Crédito Electrónica (código 05, versión 4 - Normativa 2.0)
   */
  buildNc05Json(params: {
    dto: CreateDteBorradorDto;
    emisor: any;
    numeroControl: string;
    codigoGeneracion?: string;
  }): any {
    const base = this.buildCcf03Json(params);
    base.identificacion.tipoDte = '05';
    base.identificacion.version = 4;
    return base;
  }

  /**
   * Valida reglas normativas para Nota de Crédito (05, versión 4 - Normativa 2.0)
   */
  validateNc05Json(json: any): {
    valid: boolean;
    errors: string[];
    validationErrors: Array<{ path: string; message: string }>;
  } {
    const validationErrors: Array<{ path: string; message: string }> = [];

    if (json?.identificacion?.tipoDte !== '05') {
      validationErrors.push({
        path: '/identificacion/tipoDte',
        message: 'El tipoDte debe ser 05 para Nota de Crédito.',
      });
    }
    if (json?.identificacion?.version !== 4) {
      validationErrors.push({
        path: '/identificacion/version',
        message:
          'Normativa 2.0: Para Nota de Crédito (05) la versión de schema debe ser 4.',
      });
    }

    const ccfBaseline = this.validateCcf03Json({
      ...json,
      identificacion: {
        ...(json?.identificacion ?? {}),
        tipoDte: '03',
        version: json?.identificacion?.version ?? 4,
      },
    });
    for (const issue of ccfBaseline.validationErrors) {
      if (issue.path === '/identificacion/tipoDte') continue;
      validationErrors.push(issue);
    }

    return {
      valid: validationErrors.length === 0,
      errors: validationErrors.map((e) =>
        e.path ? `${e.path}: ${e.message}` : e.message,
      ),
      validationErrors,
    };
  }
}
