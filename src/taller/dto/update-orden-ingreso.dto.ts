import { PartialType } from '@nestjs/swagger';
import { CreateOrdenIngresoDto } from './create-orden-ingreso.dto';

export class UpdateOrdenIngresoDto extends PartialType(CreateOrdenIngresoDto) {}
