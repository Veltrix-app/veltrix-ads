import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { getSingleHeader, SESSION_HEADER } from './auth-session';
import { AuthService } from './auth.service';
import { AuthenticatedRequest } from './interfaces/authenticated-request.interface';

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const sessionHeader = request.headers[SESSION_HEADER];

    if (sessionHeader !== undefined) {
      const sessionToken = getSingleHeader(sessionHeader);

      if (!sessionToken) {
        throw new UnauthorizedException('Session token header is malformed.');
      }

      request.authenticatedSessionToken = sessionToken;
      request.authenticatedUser =
        await this.authService.getSessionAccess(sessionToken);

      return true;
    }

    if (
      request.headers['x-veltrix-user-id'] === undefined &&
      request.headers['x-veltrix-user-email'] === undefined
    ) {
      throw new UnauthorizedException('Sign in to continue.');
    }

    request.authenticatedSessionToken = undefined;
    request.authenticatedUser = await this.authService.authenticateFromHeaders(
      request.headers,
    );

    return true;
  }
}
