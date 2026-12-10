import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BillingDteModule } from './billing-dte/billing-dte.module';
import { AuthModule } from './core/auth/auth.module';
import { MailModule } from './core/mail/mail.module';
import { UsersModule } from './core/users/users.module';
import configuration from './core/config/configuration';
import { assertAllowedDatabaseUrl } from './core/config/database-url.guard';
import { CryptoModule } from './core/crypto/crypto.module';
import { HealthModule } from './core/health/health.module';
import { PrismaModule } from './core/prisma/prisma.module';
import { TallerModule } from './taller/taller.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    PrismaModule,
    CryptoModule,
    MailModule,
    AuthModule,
    UsersModule,
    HealthModule,
    BillingDteModule,
    TallerModule,
  ],
})
export class AppModule {
  constructor() {
    assertAllowedDatabaseUrl(process.env.DATABASE_URL);
  }
}
