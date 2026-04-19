import {
  Body,
  Controller,
  Get,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { AccessContext } from './auth.types';
import { AccessGuard } from './access.guard';
import { AuthService } from './auth.service';
import { CurrentSessionToken } from './current-session-token.decorator';
import { CurrentUser } from './current-user.decorator';
import { BootstrapAccessDto } from './dto/bootstrap-access.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() body: RegisterDto) {
    return this.authService.register(body);
  }

  @Post('login')
  login(@Body() body: LoginDto) {
    return this.authService.login(body);
  }

  @Post('bootstrap')
  bootstrap(@Body() body: BootstrapAccessDto) {
    return this.authService.bootstrapAccess(body);
  }

  @Post('logout')
  @UseGuards(AccessGuard)
  logout(@CurrentSessionToken() sessionToken?: string) {
    if (!sessionToken) {
      throw new UnauthorizedException(
        'A valid session token is required to logout.',
      );
    }

    return this.authService.logout(sessionToken);
  }

  @Get('session')
  @UseGuards(AccessGuard)
  getSession(@CurrentUser() user: AccessContext) {
    return user;
  }
}
