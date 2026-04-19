import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticatedRequest } from './interfaces/authenticated-request.interface';
import { AuthService } from './auth.service';

@Injectable()
export class DevAccessGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.authenticatedUser = await this.authService.authenticateFromHeaders(
      request.headers,
    );

    if (!request.authenticatedUser) {
      throw new UnauthorizedException(
        'No authenticated Veltrix Ads user found.',
      );
    }

    return true;
  }
}
