import { BadRequestException } from '@nestjs/common';

export function throwDteValidationException(validation: {
  validationErrors: Array<{ path: string; message: string }>;
}) {
  throw new BadRequestException({
    message: 'Error de validación en la estructura del DTE (Normativa 2.0)',
    validationErrors: validation.validationErrors,
  });
}
