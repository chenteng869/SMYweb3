import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { PrismaService } from '../../common/prisma.service';
import { TokenBlacklistService } from './token-blacklist.service';
import { LoginProtectionService } from './login-protection.service';
import { WalletsModule } from '../wallets/wallets.module';
import { SmsModule } from '../sms/sms.module';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: () => ({
        secret: process.env.JWT_SECRET || 'wopc-super-secret-key-2026',
        signOptions: { expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as any },
      }),
    }),
    WalletsModule,
    SmsModule,
  ],
  providers: [
    AuthService,
    JwtStrategy,
    PrismaService,
    TokenBlacklistService,
    LoginProtectionService,
  ],
  controllers: [AuthController],
  exports: [JwtStrategy, PassportModule, TokenBlacklistService, LoginProtectionService],
})
export class AuthModule {}
