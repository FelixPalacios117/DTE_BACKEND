import { Injectable, NotFoundException } from '@nestjs/common';
import {
  CATALOG_001_AMBIENTE,
  CATALOG_002_TIPO_DTE,
  CATALOG_009_TIPO_ESTABLECIMIENTO,
  CATALOG_011_TIPOS_ITEM,
  CATALOG_012_DEPARTAMENTOS,
  CATALOG_012_MUNICIPIOS,
  CATALOG_013_DISTRITOS,
  CATALOG_014_UNIDADES_MEDIDA,
  CATALOG_015_TRIBUTOS,
  CATALOG_016_CONDICION_OPERACION,
  CATALOG_017_FORMAS_PAGO,
  CATALOG_019_ACTIVIDADES_ECONOMICAS,
  CATALOG_022_TIPO_DOCUMENTO,
  CatalogItem,
} from './catalogs.data';

@Injectable()
export class CatalogsService {
  private readonly catalogMap: Record<
    string,
    { nombre: string; items: CatalogItem[] }
  > = {
    'CAT-001': { nombre: 'Ambiente de Destino', items: CATALOG_001_AMBIENTE },
    'CAT-002': {
      nombre: 'Tipo de Documento Tributario Electrónico (DTE)',
      items: CATALOG_002_TIPO_DTE,
    },
    'CAT-009': {
      nombre: 'Tipo de Establecimiento',
      items: CATALOG_009_TIPO_ESTABLECIMIENTO,
    },
    'CAT-011': {
      nombre: 'Tipos de Ítem (Bienes o Servicios)',
      items: CATALOG_011_TIPOS_ITEM,
    },
    'CAT-012': {
      nombre: 'Departamentos de El Salvador',
      items: CATALOG_012_DEPARTAMENTOS,
    },
    'CAT-013': {
      nombre: 'Distritos de El Salvador (Normativa 2.0)',
      items: CATALOG_013_DISTRITOS,
    },
    'CAT-014': {
      nombre: 'Unidades de Medida',
      items: CATALOG_014_UNIDADES_MEDIDA,
    },
    'CAT-015': {
      nombre: 'Códigos de Tributos',
      items: CATALOG_015_TRIBUTOS,
    },
    'CAT-016': {
      nombre: 'Condición de la Operación',
      items: CATALOG_016_CONDICION_OPERACION,
    },
    'CAT-017': {
      nombre: 'Formas de Pago',
      items: CATALOG_017_FORMAS_PAGO,
    },
    'CAT-019': {
      nombre: 'Actividades Económicas',
      items: CATALOG_019_ACTIVIDADES_ECONOMICAS,
    },
    'CAT-022': {
      nombre: 'Tipo de Documento de Identificación del Receptor',
      items: CATALOG_022_TIPO_DOCUMENTO,
    },
  };

  listAll() {
    return Object.entries(this.catalogMap).map(([codigo, val]) => ({
      codigo,
      nombre: val.nombre,
      totalItems: val.items.length,
    }));
  }

  getCatalog(codigo: string): CatalogItem[] {
    const normalized = codigo.toUpperCase().trim();

    // Retrocompatibilidad con consultas anteriores
    if (normalized === 'CAT-003') return this.catalogMap['CAT-002'].items;
    if (normalized === 'CAT-MUNICIPIOS') return CATALOG_012_MUNICIPIOS;

    const entry = this.catalogMap[normalized];
    if (!entry) {
      throw new NotFoundException(
        `Catálogo '${codigo}' no encontrado. Disponibles: ${Object.keys(this.catalogMap).join(', ')}`,
      );
    }
    return entry.items;
  }

  getMunicipiosByDepartamento(deptoId: string): CatalogItem[] {
    const formattedDepto = deptoId.padStart(2, '0');
    return CATALOG_012_MUNICIPIOS.filter(
      (m) => m.departamentoId === formattedDepto,
    );
  }

  getDistritosByMunicipio(muniId: string, deptoId?: string): CatalogItem[] {
    const formattedMuni = muniId.padStart(2, '0');
    const matches = CATALOG_013_DISTRITOS.filter((d) => {
      const matchMuni = d.municipioId === formattedMuni;
      if (deptoId) {
        return matchMuni && d.departamentoId === deptoId.padStart(2, '0');
      }
      return matchMuni;
    });

    if (matches.length > 0) {
      return matches;
    }

    // Fallback defensivo para que ningún municipio quede sin distritos
    return [
      {
        codigo: '01',
        descripcion: 'Distrito Central / Principal',
        departamentoId: deptoId?.padStart(2, '0') || '06',
        municipioId: formattedMuni,
      },
    ];
  }
}
