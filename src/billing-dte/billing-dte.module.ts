import { Module } from '@nestjs/common';
import { CatalogsModule } from './catalogs/catalogs.module';
import { ClientesModule } from './clientes/clientes.module';
import { CorrelativosModule } from './correlativos/correlativos.module';
import { DtesModule } from './dtes/dtes.module';
import { EmisorModule } from './emisor/emisor.module';
import { FirmaModule } from './firma/firma.module';
import { MhModule } from './mh/mh.module';
import { ProductosModule } from './productos/productos.module';

@Module({
  imports: [
    EmisorModule,
    CatalogsModule,
    ClientesModule,
    ProductosModule,
    CorrelativosModule,
    MhModule,
    DtesModule,
    FirmaModule,
  ],
  exports: [
    EmisorModule,
    CatalogsModule,
    ClientesModule,
    ProductosModule,
    CorrelativosModule,
    MhModule,
    DtesModule,
    FirmaModule,
  ],
})
export class BillingDteModule {}
