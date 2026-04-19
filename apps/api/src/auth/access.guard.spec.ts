import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { IncomingHttpHeaders } from 'node:http';
import { AccessGuard } from './access.guard';
import { AuthController } from './auth.controller';
import type { AuthenticatedRequest } from './interfaces/authenticated-request.interface';

type RequestFixture = Pick<
  AuthenticatedRequest,
  'headers' | 'authenticatedSessionToken' | 'authenticatedUser'
>;

function createRequest(headers: IncomingHttpHeaders): RequestFixture {
  return { headers };
}

function createContext(request: RequestFixture): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as ExecutionContext;
}

describe('AccessGuard', () => {
  const authService = {
    getSessionAccess: jest.fn(),
    authenticateFromHeaders: jest.fn(),
  };

  const guard = new AccessGuard(authService as never);

  beforeEach(() => {
    authService.getSessionAccess.mockReset();
    authService.authenticateFromHeaders.mockReset();
    authService.getSessionAccess.mockResolvedValue({
      user: {
        id: 'user-1',
        email: 'founder@veltrix.io',
      },
    });
    authService.authenticateFromHeaders.mockResolvedValue({
      user: {
        id: 'user-2',
        email: 'builder@veltrix.io',
      },
    });
  });

  it('prefers the session header over development headers', async () => {
    const request = createRequest({
      'x-veltrix-session-token': 'opaque-session',
      'x-veltrix-user-email': 'founder@veltrix.io',
    });

    const result = await guard.canActivate(createContext(request));

    expect(result).toBe(true);
    expect(authService.getSessionAccess).toHaveBeenCalledWith('opaque-session');
    expect(authService.authenticateFromHeaders).not.toHaveBeenCalled();
    expect(request.authenticatedSessionToken).toBe('opaque-session');
  });

  it('falls back to development headers when the session header is absent', async () => {
    const request = createRequest({
      'x-veltrix-user-email': 'builder@veltrix.io',
    });

    const result = await guard.canActivate(createContext(request));

    expect(result).toBe(true);
    expect(authService.authenticateFromHeaders).toHaveBeenCalledWith(
      request.headers,
    );
    expect(authService.getSessionAccess).not.toHaveBeenCalled();
    expect(request.authenticatedSessionToken).toBeUndefined();
  });

  it('rejects duplicate session header values instead of falling back', async () => {
    const request = createRequest({
      'x-veltrix-session-token': ['first-token', 'second-token'],
      'x-veltrix-user-email': 'builder@veltrix.io',
    });

    await expect(
      guard.canActivate(createContext(request)),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(authService.getSessionAccess).not.toHaveBeenCalled();
    expect(authService.authenticateFromHeaders).not.toHaveBeenCalled();
    expect(request.authenticatedSessionToken).toBeUndefined();
  });

  it('rejects an empty session header instead of falling back', async () => {
    const request = createRequest({
      'x-veltrix-session-token': '',
      'x-veltrix-user-email': 'builder@veltrix.io',
    });

    await expect(
      guard.canActivate(createContext(request)),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(authService.getSessionAccess).not.toHaveBeenCalled();
    expect(authService.authenticateFromHeaders).not.toHaveBeenCalled();
    expect(request.authenticatedSessionToken).toBeUndefined();
  });

  it('rejects requests that provide neither a session token nor development headers', async () => {
    const request = createRequest({});

    await expect(guard.canActivate(createContext(request))).rejects.toThrow(
      'Sign in to continue.',
    );

    expect(authService.getSessionAccess).not.toHaveBeenCalled();
    expect(authService.authenticateFromHeaders).not.toHaveBeenCalled();
  });
});

describe('AuthController logout', () => {
  const authService = {
    logout: jest.fn(),
  };

  const controller = new AuthController(authService as never);

  beforeEach(() => {
    authService.logout.mockReset();
    authService.logout.mockResolvedValue(undefined);
  });

  it('forwards a real session token to the auth service', async () => {
    await expect(controller.logout('opaque-session')).resolves.toBeUndefined();

    expect(authService.logout).toHaveBeenCalledWith('opaque-session');
  });

  it('rejects dev-header-only logout requests without a session token', () => {
    expect(() => controller.logout(undefined as never)).toThrow(
      UnauthorizedException,
    );

    expect(authService.logout).not.toHaveBeenCalled();
  });
});
