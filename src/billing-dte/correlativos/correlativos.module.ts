import { Module } from '@nestjs/common';
import { CorrelativosController } from './correlativos.controller';
import { CorrelativosService } from './correlativos.service';

@Module({
  controllers: [CorrelativosController],
  providers: [CorrelativosService],
  exports: [CorrelativosService],
})
export class CorrelativosModule {}
