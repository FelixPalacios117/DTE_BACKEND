import { Module } from '@nestjs/common';
import { CorrelativosModule } from '../correlativos/correlativos.module';
import { MhModule } from '../mh/mh.module';
import { DteBuilderService } from './dte-builder.service';
import { DtePdfService } from './dte-pdf.service';
import { DtesController } from './dtes.controller';
import { DtesService } from './dtes.service';
import { DteValidatorService } from './validator/dte-validator.service';

@Module({
  imports: [CorrelativosModule, MhModule],
  controllers: [DtesController],
  providers: [
    DtesService,
    DteBuilderService,
    DtePdfService,
    DteValidatorService,
  ],
  exports: [DtesService, DteBuilderService, DtePdfService, DteValidatorService],
})
export class DtesModule {}
