import { Module } from '@nestjs/common';
import { AccessGuard } from './access.guard';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { DevAccessGuard } from './dev-access.guard';

@Module({
  controllers: [AuthController],
  providers: [AuthService, AccessGuard, DevAccessGuard],
  exports: [AuthService, AccessGuard, DevAccessGuard],
})
export class AuthModule {}
