import { Injectable, Logger } from '@nestjs/common';
import Ajv, { ValidateFunction } from 'ajv';
import addFormats from 'ajv-formats';
import * as fs from 'fs';
import * as path from 'path';

export interface DteValidationError {
  path: string;
  message: string;
}

export interface DteValidationResult {
  valid: boolean;
  errors: DteValidationError[];
}

@Injectable()
export class DteValidatorService {
  private readonly logger = new Logger(DteValidatorService.name);
  private readonly ajv: Ajv;
  private readonly validators = new Map<string, ValidateFunction>();

  constructor() {
    this.ajv = new Ajv({
      allErrors: true,
      strict: false,
      coerceTypes: true,
    });
    addFormats(this.ajv);

    this.loadSchemas();
  }

  private loadSchemas() {
    try {
      // 1. DTE-FE-v2.json (Factura versión 2 - Normativa 2.0)
      const possiblePaths = [
        path.resolve(process.cwd(), 'schemas/mh/DTE-FE-v2.json'),
        path.resolve(__dirname, '../../../../schemas/mh/DTE-FE-v2.json'),
      ];

      const schemaPath = possiblePaths.find((p) => fs.existsSync(p));

      if (schemaPath) {
        const schemaJson = JSON.parse(fs.readFileSync(schemaPath, 'utf-8'));
        const validator = this.ajv.compile(schemaJson);
        this.validators.set('01:2', validator);
        this.logger.log('Schema DTE-FE-v2.json cargado y compilado con éxito');
      } else {
        this.logger.warn('No se encontró archivo DTE-FE-v2.json en disco');
      }
    } catch (err: any) {
      this.logger.error(
        `Error al compilar schemas Ajv: ${err.message}`,
        err.stack,
      );
    }
  }

  /**
   * Valida un DTE según tipo y versión de esquema 2.0
   */
  validate(tipoDte: string, version: number, data: any): DteValidationResult {
    const key = `${tipoDte}:${version}`;
    const validator = this.validators.get(key);

    if (!validator) {
      if (tipoDte === '01' && version !== 2) {
        return {
          valid: false,
          errors: [
            {
              path: '/identificacion/version',
              message:
                'Normativa 2.0: Para Factura Electrónica (01) la versión de schema debe ser 2.',
            },
          ],
        };
      }
      if (tipoDte === '01' && version === 2) {
        return {
          valid: false,
          errors: [
            {
              path: '/',
              message:
                'No se cargó el schema DTE-FE-v2.json; no es posible validar el DTE.',
            },
          ],
        };
      }
      return { valid: true, errors: [] };
    }

    const valid = validator(data);

    if (valid) {
      return { valid: true, errors: [] };
    }

    const errors: DteValidationError[] = (validator.errors || []).map(
      (err) => ({
        path: err.instancePath || err.schemaPath || '/',
        message: `${err.instancePath ? err.instancePath + ': ' : ''}${err.message || 'Valor inválido'}`,
      }),
    );

    return { valid: false, errors };
  }
}
