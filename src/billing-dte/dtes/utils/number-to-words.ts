/**
 * Conversión de números a letras según formato estándar de facturación en El Salvador.
 * Ejemplo: 125.50 -> "CIENTO VEINTICINCO 50/100 USD"
 */

const UNIDADES = [
  '',
  'UN',
  'DOS',
  'TRES',
  'CUATRO',
  'CINCO',
  'SEIS',
  'SIETE',
  'OCHO',
  'NUEVE',
  'DIEZ',
  'ONCE',
  'DOCE',
  'TRECE',
  'CATORCE',
  'QUINCE',
  'DIECISÉIS',
  'DIECISIETE',
  'DIECIOCHO',
  'DIECINUEVE',
  'VEINTE',
];

const DECENAS = [
  '',
  '',
  'VEINTI',
  'TREINTA',
  'CUARENTA',
  'CINCUENTA',
  'SESENTA',
  'SETENTA',
  'OCHENTA',
  'NOVENTA',
];

const CENTENAS = [
  '',
  'CIENTO',
  'DOSCIENTOS',
  'TRESCIENTOS',
  'CUATROCIENTOS',
  'QUINIENTOS',
  'SEISCIENTOS',
  'SETECIENTOS',
  'OCHOCIENTOS',
  'NOVECIENTOS',
];

function convertirSeccion(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'CIEN';

  let resultado = '';

  // Centenas
  const c = Math.floor(n / 100);
  const restoCentena = n % 100;
  if (c > 0) {
    resultado += CENTENAS[c] + ' ';
  }

  // Decenas y unidades
  if (restoCentena <= 20) {
    resultado += UNIDADES[restoCentena];
  } else {
    const d = Math.floor(restoCentena / 10);
    const u = restoCentena % 10;
    if (d === 2 && u > 0) {
      resultado += 'VEINTI' + UNIDADES[u];
    } else {
      resultado += DECENAS[d];
      if (u > 0) {
        resultado += ' Y ' + UNIDADES[u];
      }
    }
  }

  return resultado.trim();
}

export function numeroALetrasDte(monto: number): string {
  const redondeado = Math.round(monto * 100) / 100;
  const entero = Math.floor(redondeado);
  const centavos = Math.round((redondeado - entero) * 100);
  const centavosStr = centavos.toString().padStart(2, '0') + '/100 USD';

  if (entero === 0) {
    return `CERO DÓLARES CON ${centavosStr}`;
  }

  let palabras = '';

  // Millones (hasta 999 millones)
  const millones = Math.floor(entero / 1_000_000);
  const miles = Math.floor((entero % 1_000_000) / 1_000);
  const unidades = entero % 1_000;

  if (millones > 0) {
    if (millones === 1) {
      palabras += 'UN MILLÓN ';
    } else {
      palabras += `${convertirSeccion(millones)} MILLONES `;
    }
  }

  if (miles > 0) {
    if (miles === 1) {
      palabras += 'MIL ';
    } else {
      palabras += `${convertirSeccion(miles)} MIL `;
    }
  }

  if (unidades > 0) {
    palabras += convertirSeccion(unidades);
  }

  const moneda = entero === 1 ? 'DÓLAR' : 'DÓLARES';
  return `${palabras.trim()} ${moneda} CON ${centavosStr}`;
}
