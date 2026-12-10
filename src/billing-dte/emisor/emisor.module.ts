import { Module } from '@nestjs/common';
import { EmisorController } from './emisor.controller';
import { EmisorService } from './emisor.service';

@Module({
  controllers: [EmisorController],
  providers: [EmisorService],
  exports: [EmisorService],
})
export class EmisorModule {}
