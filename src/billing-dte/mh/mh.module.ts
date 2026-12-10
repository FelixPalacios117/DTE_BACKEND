import { Module } from '@nestjs/common';
import { EmisorModule } from '../emisor/emisor.module';
import { MhAuthService } from './mh-auth.service';
import { MhConsultaService } from './mh-consulta.service';
import { MhController } from './mh.controller';
import { MhHttpClient } from './mh-http.client';
import { MhIdEnvioService } from './mh-id-envio.service';
import { MhRecepcionService } from './mh-recepcion.service';

@Module({
  imports: [EmisorModule],
  controllers: [MhController],
  providers: [
    MhHttpClient,
    MhAuthService,
    MhIdEnvioService,
    MhRecepcionService,
    MhConsultaService,
  ],
  exports: [
    MhHttpClient,
    MhAuthService,
    MhIdEnvioService,
    MhRecepcionService,
    MhConsultaService,
  ],
})
export class MhModule {}
