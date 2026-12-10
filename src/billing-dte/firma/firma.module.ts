import { Module } from '@nestjs/common';
import { EmisorModule } from '../emisor/emisor.module';
import { DtesModule } from '../dtes/dtes.module';
import { FirmaController } from './firma.controller';
import { FirmaService } from './firma.service';

@Module({
  imports: [EmisorModule, DtesModule],
  controllers: [FirmaController],
  providers: [FirmaService],
  exports: [FirmaService],
})
export class FirmaModule {}
