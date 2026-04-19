# Veltrix Ads Email And Password Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship self-serve email/password signup, login, logout, and server-validated cookie sessions for Veltrix Ads while keeping the current bootstrap header flow available as a local-development fallback.

**Architecture:** `apps/api` becomes the source of truth for password hashing and session persistence. `apps/web` adds thin Next route handlers that proxy auth requests to the API, set an `httpOnly` cookie named `veltrix_ads_session`, and gate the private operator surfaces with server-side session checks. Existing protected API controllers move from dev-header-only auth to a composite access guard that prefers a real session token and falls back to `x-veltrix-user-email` only in development.

**Tech Stack:** NestJS 11, Prisma 6, PostgreSQL, Next.js 16 App Router, React 19, Node `crypto`, `argon2`, Vitest, React Testing Library, Jest

---

## File Map

### API

- Modify: `apps/api/package.json`
- Modify: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/0007_auth_sessions/migration.sql`
- Create: `apps/api/src/auth/auth-session.ts`
- Create: `apps/api/src/auth/auth-session.spec.ts`
- Modify: `apps/api/src/auth/auth.types.ts`
- Modify: `apps/api/src/auth/auth.service.ts`
- Create: `apps/api/src/auth/auth.service.spec.ts`
- Create: `apps/api/src/auth/access.guard.ts`
- Create: `apps/api/src/auth/access.guard.spec.ts`
- Create: `apps/api/src/auth/current-session-token.decorator.ts`
- Create: `apps/api/src/auth/dto/register.dto.ts`
- Create: `apps/api/src/auth/dto/login.dto.ts`
- Modify: `apps/api/src/auth/auth.controller.ts`
- Modify: `apps/api/src/auth/auth.module.ts`
- Modify: `apps/api/src/auth/current-user.decorator.ts`
- Modify: `apps/api/src/auth/interfaces/authenticated-request.interface.ts`
- Modify: `apps/api/src/campaigns/campaigns.controller.ts`
- Modify: `apps/api/src/organizations/organizations.controller.ts`
- Modify: `apps/api/src/users/users.controller.ts`
- Modify: `apps/api/src/marketplace/marketplace.controller.ts`
- Modify: `apps/api/src/operations/operations.controller.ts`

### Web

- Modify: `apps/web/package.json`
- Create: `apps/web/vitest.config.ts`
- Create: `apps/web/src/test/setup.ts`
- Create: `apps/web/src/lib/auth/session-cookie.ts`
- Create: `apps/web/src/lib/auth/session-cookie.test.ts`
- Create: `apps/web/src/lib/auth/server-auth.ts`
- Create: `apps/web/src/lib/auth/server-auth.test.ts`
- Create: `apps/web/src/app/api/auth/register/route.ts`
- Create: `apps/web/src/app/api/auth/login/route.ts`
- Create: `apps/web/src/app/api/auth/logout/route.ts`
- Create: `apps/web/src/app/api/auth/session/route.ts`
- Create: `apps/web/src/app/login/page.tsx`
- Create: `apps/web/src/app/login/login-form.tsx`
- Create: `apps/web/src/app/login/login-form.test.tsx`
- Create: `apps/web/src/app/signup/page.tsx`
- Create: `apps/web/src/app/signup/signup-form.tsx`
- Create: `apps/web/src/app/signup/signup-form.test.tsx`
- Modify: `apps/web/src/app/layout.tsx`
- Modify: `apps/web/src/app/globals.css`
- Modify: `apps/web/src/lib/veltrix-data.ts`
- Modify: `apps/web/src/app/page.tsx`
- Modify: `apps/web/src/app/campaigns/new/page.tsx`
- Modify: `apps/web/src/app/campaigns/[slug]/page.tsx`
- Modify: `apps/web/src/app/ops/page.tsx`
- Modify: `apps/web/src/app/api/campaigns/proxy.ts`
- Modify: `apps/web/src/app/api/ops/proxy.ts`
- Modify: `apps/web/src/app/marketplace/[slug]/page.tsx`

### Root Docs And Scripts

- Modify: `package.json`
- Modify: `.env.example`
- Modify: `README.md`

### Boundaries

- `apps/api/src/auth/auth-session.ts` owns normalization, token generation, hashing, and expiry math.
- `apps/api/src/auth/auth.service.ts` owns register, login, logout, session lookup, and fallback dev-header auth.
- `apps/api/src/auth/access.guard.ts` is the only guard used by private API controllers after this slice.
- `apps/web/src/lib/auth/session-cookie.ts` is the only place that knows the cookie name and cookie flags.
- `apps/web/src/lib/auth/server-auth.ts` is the only place that reads cookies, calls `/auth/session`, and exposes redirect-ready helpers for private pages and internal proxy routes.
- `apps/web/src/lib/veltrix-data.ts` keeps domain fetches; it should only ask `server-auth.ts` for headers or access context and should never parse cookies directly.

### Constants To Keep Consistent

- Cookie name: `veltrix_ads_session`
- Session header from web to API: `x-veltrix-session-token`
- Absolute session duration: `30` days
- Public routes in step 1: `/login`, `/signup`, `/marketplace/[slug]`
- Protected routes in step 1: `/`, `/campaigns/*`, `/ops`

### Task 1: Add Auth Session Persistence And Pure Auth Helpers

**Files:**
- Modify: `apps/api/package.json`
- Modify: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/0007_auth_sessions/migration.sql`
- Create: `apps/api/src/auth/auth-session.ts`
- Create: `apps/api/src/auth/auth-session.spec.ts`

- [ ] **Step 1: Write the failing helper test**

```ts
import {
  buildSessionExpiry,
  hashSessionToken,
  normalizeEmail,
} from './auth-session';

describe('auth-session helpers', () => {
  it('normalizes email and hashes tokens deterministically', () => {
    expect(normalizeEmail(' Founder@Veltrix.io ')).toBe('founder@veltrix.io');
    expect(hashSessionToken('token-123')).toHaveLength(64);
    expect(hashSessionToken('token-123')).toBe(hashSessionToken('token-123'));
  });

  it('creates a 30 day expiry window', () => {
    const now = new Date('2026-04-19T08:00:00.000Z');
    expect(buildSessionExpiry(now).toISOString()).toBe(
      '2026-05-19T08:00:00.000Z',
    );
  });
});
```

- [ ] **Step 2: Run the helper test and confirm it fails**

Run: `npm run test -w apps/api -- auth/auth-session.spec.ts --runInBand`

Expected: Jest fails with `Cannot find module './auth-session'` or `buildSessionExpiry is not a function`.

- [ ] **Step 3: Add the auth persistence model and helper implementation**

Install the password hashing dependency:

```bash
npm install -w apps/api argon2
```

Add the Prisma fields and model:

```prisma
model User {
  id                String                 @id @default(cuid())
  email             String                 @unique
  displayName       String?
  externalAuthId    String?                @unique
  passwordHash      String?
  passwordUpdatedAt DateTime?
  lastLoginAt       DateTime?
  role              UserRole               @default(PLATFORM_USER)
  status            UserStatus             @default(ACTIVE)
  authSessions      AuthSession[]
  creatorProfile    CreatorProfile?
  memberships       OrganizationMembership[]
  createdAt         DateTime               @default(now())
  updatedAt         DateTime               @updatedAt
}

model AuthSession {
  id         String   @id @default(cuid())
  userId     String
  tokenHash  String   @unique
  expiresAt  DateTime
  lastSeenAt DateTime @default(now())
  createdAt  DateTime @default(now())
  revokedAt  DateTime?
  ipAddress  String?
  userAgent  String?
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, expiresAt])
}
```

Create the helper module:

```ts
import { createHash, randomBytes } from 'node:crypto';

export const SESSION_HEADER = 'x-veltrix-session-token';
export const SESSION_TTL_DAYS = 30;

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function createSessionToken() {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function getSingleHeader(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function buildSessionExpiry(now = new Date()) {
  const expiresAt = new Date(now);
  expiresAt.setUTCDate(expiresAt.getUTCDate() + SESSION_TTL_DAYS);
  return expiresAt;
}
```

Generate the migration SQL after updating the schema:

```bash
npm run prisma:migrate:dev -w apps/api -- --name auth_sessions
```

- [ ] **Step 4: Run the helper test and Prisma generate**

Run: `npm run test -w apps/api -- auth/auth-session.spec.ts --runInBand`

Expected: PASS

Run: `npm run prisma:generate -w apps/api`

Expected: `Generated Prisma Client` appears once with no schema errors.

- [ ] **Step 5: Create a checkpoint commit**

Run:

```bash
git rev-parse --is-inside-work-tree
git add apps/api/package.json apps/api/prisma/schema.prisma apps/api/prisma/migrations/0007_auth_sessions/migration.sql apps/api/src/auth/auth-session.ts apps/api/src/auth/auth-session.spec.ts
git commit -m "feat(api): add auth session persistence"
```

Expected: the first command prints `true`; if it prints `false`, note the skipped commit in your task log and continue.

### Task 2: Implement Register, Login, Logout, And Session Lookup In The API

**Files:**
- Create: `apps/api/src/auth/dto/register.dto.ts`
- Create: `apps/api/src/auth/dto/login.dto.ts`
- Modify: `apps/api/src/auth/auth.types.ts`
- Modify: `apps/api/src/auth/auth.service.ts`
- Create: `apps/api/src/auth/auth.service.spec.ts`

- [ ] **Step 1: Write the failing service tests**

```ts
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';

jest.mock('argon2', () => ({
  hash: jest.fn(),
  verify: jest.fn(),
}));

describe('AuthService password auth', () => {
  it('registers a user and returns an opaque session token', async () => {
    const result = await service.register({
      email: 'Founder@Veltrix.io',
      password: 'supersecret',
      displayName: 'Founder',
    });

    expect(result.session.token).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    expect(result.access.user.email).toBe('founder@veltrix.io');
  });

  it('rejects duplicate registration', async () => {
    await expect(
      service.register({
        email: 'founder@veltrix.io',
        password: 'supersecret',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects login when the password is wrong', async () => {
    await expect(
      service.login({
        email: 'founder@veltrix.io',
        password: 'wrongpass',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('revokes an active session on logout', async () => {
    await service.logout('session-token');
    expect(prisma.authSession.updateMany).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run the service tests and confirm they fail**

Run: `npm run test -w apps/api -- auth/auth.service.spec.ts --runInBand`

Expected: FAIL because `register`, `login`, and `logout` do not exist on `AuthService`.

- [ ] **Step 3: Implement DTOs, session envelope types, and service methods**

Create the DTOs:

```ts
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsString()
  displayName?: string;
}
```

```ts
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}
```

Extend `auth.types.ts` with a session-aware return type:

```ts
export type SessionEnvelope = {
  access: AccessContext;
  session: {
    token: string;
    expiresAt: Date;
  };
};
```

Add the new service surface:

```ts
async register(input: RegisterDto): Promise<SessionEnvelope> {
  const email = normalizeEmail(input.email);
  const existing = await this.prisma.user.findUnique({ where: { email } });

  if (existing) {
    throw new ConflictException('An account with this email already exists.');
  }

  const passwordHash = await argon2.hash(input.password);

  return this.prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        displayName: input.displayName?.trim() || undefined,
        passwordHash,
        passwordUpdatedAt: new Date(),
        lastLoginAt: new Date(),
      },
    });

    return this.createSessionEnvelope(tx, user.id);
  });
}

async login(input: LoginDto): Promise<SessionEnvelope> {
  const email = normalizeEmail(input.email);
  const user = await this.prisma.user.findUnique({
    where: { email },
    include: userAccessInclude,
  });

  if (!user || !user.passwordHash) {
    throw new UnauthorizedException('Invalid email or password.');
  }

  const isValid = await argon2.verify(user.passwordHash, input.password);

  if (!isValid) {
    throw new UnauthorizedException('Invalid email or password.');
  }

  await this.prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  return this.prisma.$transaction(async (tx) => this.createSessionEnvelope(tx, user.id));
}

async getSessionAccess(token: string): Promise<AccessContext> {
  const session = await this.prisma.authSession.findFirst({
    where: {
      tokenHash: hashSessionToken(token),
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    include: {
      user: {
        include: userAccessInclude,
      },
    },
  });

  if (!session) {
    throw new UnauthorizedException('Session is invalid or expired.');
  }

  await this.prisma.authSession.update({
    where: { id: session.id },
    data: { lastSeenAt: new Date() },
  });

  return toAccessContext(session.user);
}

async logout(token: string) {
  await this.prisma.authSession.updateMany({
    where: {
      tokenHash: hashSessionToken(token),
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });
}
```

Use a private helper for session creation:

```ts
private async createSessionEnvelope(tx: Prisma.TransactionClient, userId: string): Promise<SessionEnvelope> {
  const token = createSessionToken();
  const expiresAt = buildSessionExpiry();

  await tx.authSession.create({
    data: {
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt,
    },
  });

  const accessUser = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    include: userAccessInclude,
  });

  return {
    access: toAccessContext(accessUser),
    session: {
      token,
      expiresAt,
    },
  };
}
```

- [ ] **Step 4: Run the service tests**

Run: `npm run test -w apps/api -- auth/auth.service.spec.ts --runInBand`

Expected: PASS

- [ ] **Step 5: Create a checkpoint commit**

Run:

```bash
git rev-parse --is-inside-work-tree
git add apps/api/src/auth/dto/register.dto.ts apps/api/src/auth/dto/login.dto.ts apps/api/src/auth/auth.types.ts apps/api/src/auth/auth.service.ts apps/api/src/auth/auth.service.spec.ts
git commit -m "feat(api): implement password auth service"
```

Expected: the first command prints `true`; if it prints `false`, note the skipped commit in your task log and continue.

### Task 3: Expose The Auth API And Replace Dev-Only Guards With A Composite Access Guard

**Files:**
- Create: `apps/api/src/auth/access.guard.ts`
- Create: `apps/api/src/auth/access.guard.spec.ts`
- Create: `apps/api/src/auth/current-session-token.decorator.ts`
- Modify: `apps/api/src/auth/auth.controller.ts`
- Modify: `apps/api/src/auth/auth.module.ts`
- Modify: `apps/api/src/auth/current-user.decorator.ts`
- Modify: `apps/api/src/auth/interfaces/authenticated-request.interface.ts`
- Modify: `apps/api/src/campaigns/campaigns.controller.ts`
- Modify: `apps/api/src/organizations/organizations.controller.ts`
- Modify: `apps/api/src/users/users.controller.ts`
- Modify: `apps/api/src/marketplace/marketplace.controller.ts`
- Modify: `apps/api/src/operations/operations.controller.ts`

- [ ] **Step 1: Write the failing guard test**

```ts
import { ExecutionContext } from '@nestjs/common';
import { AccessGuard } from './access.guard';

describe('AccessGuard', () => {
  it('prefers the session header and falls back to development headers', async () => {
    const request = {
      headers: {
        'x-veltrix-session-token': 'opaque-session',
        'x-veltrix-user-email': 'founder@veltrix.io',
      },
    };

    const result = await guard.canActivate({
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as ExecutionContext);

    expect(result).toBe(true);
    expect(authService.getSessionAccess).toHaveBeenCalledWith('opaque-session');
    expect(authService.authenticateFromHeaders).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run the guard test and confirm it fails**

Run: `npm run test -w apps/api -- auth/access.guard.spec.ts --runInBand`

Expected: FAIL because `AccessGuard` does not exist.

- [ ] **Step 3: Implement the new guard and wire the auth controller**

Create the guard:

```ts
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { getSingleHeader, SESSION_HEADER } from './auth-session';
import { AuthService } from './auth.service';
import { AuthenticatedRequest } from './interfaces/authenticated-request.interface';

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const sessionToken = getSingleHeader(request.headers[SESSION_HEADER]);

    request.authenticatedUser = sessionToken
      ? await this.authService.getSessionAccess(sessionToken)
      : await this.authService.authenticateFromHeaders(request.headers);

    return true;
  }
}
```

Create the session-token decorator used by `logout`:

```ts
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { getSingleHeader, SESSION_HEADER } from './auth-session';
import { AuthenticatedRequest } from './interfaces/authenticated-request.interface';

export const CurrentSessionToken = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    return getSingleHeader(request.headers[SESSION_HEADER]);
  },
);
```

Update the controller surface:

```ts
@Post('register')
register(@Body() body: RegisterDto) {
  return this.authService.register(body);
}

@Post('login')
login(@Body() body: LoginDto) {
  return this.authService.login(body);
}

@Post('logout')
@UseGuards(AccessGuard)
logout(@CurrentSessionToken() sessionToken: string) {
  return this.authService.logout(sessionToken);
}

@Get('session')
@UseGuards(AccessGuard)
getSession(@CurrentUser() user: AccessContext) {
  return user;
}
```

Replace controller imports from `DevAccessGuard` to `AccessGuard` across campaigns, organizations, users, marketplace, and operations. Keep `POST /auth/bootstrap` intact so local bootstrap still works.

- [ ] **Step 4: Run the auth-focused API tests**

Run:

```bash
npm run test -w apps/api -- auth/access.guard.spec.ts --runInBand
npm run test -w apps/api -- auth/auth.service.spec.ts --runInBand
```

Expected: both commands PASS.

- [ ] **Step 5: Create a checkpoint commit**

Run:

```bash
git rev-parse --is-inside-work-tree
git add apps/api/src/auth/access.guard.ts apps/api/src/auth/access.guard.spec.ts apps/api/src/auth/current-session-token.decorator.ts apps/api/src/auth/auth.controller.ts apps/api/src/auth/auth.module.ts apps/api/src/auth/current-user.decorator.ts apps/api/src/auth/interfaces/authenticated-request.interface.ts apps/api/src/campaigns/campaigns.controller.ts apps/api/src/organizations/organizations.controller.ts apps/api/src/users/users.controller.ts apps/api/src/marketplace/marketplace.controller.ts apps/api/src/operations/operations.controller.ts
git commit -m "feat(api): expose auth routes and composite access guard"
```

Expected: the first command prints `true`; if it prints `false`, note the skipped commit in your task log and continue.

### Task 4: Add Web Auth Test Infrastructure, Cookie Helpers, And Auth Proxy Routes

**Files:**
- Modify: `apps/web/package.json`
- Modify: `package.json`
- Create: `apps/web/vitest.config.ts`
- Create: `apps/web/src/test/setup.ts`
- Create: `apps/web/src/lib/auth/session-cookie.ts`
- Create: `apps/web/src/lib/auth/session-cookie.test.ts`
- Create: `apps/web/src/lib/auth/server-auth.ts`
- Create: `apps/web/src/lib/auth/server-auth.test.ts`
- Create: `apps/web/src/app/api/auth/register/route.ts`
- Create: `apps/web/src/app/api/auth/login/route.ts`
- Create: `apps/web/src/app/api/auth/logout/route.ts`
- Create: `apps/web/src/app/api/auth/session/route.ts`

- [ ] **Step 1: Write the failing cookie helper test**

```ts
import { NextResponse } from 'next/server';
import { applySessionCookie, clearSessionCookie } from './session-cookie';

describe('session-cookie helpers', () => {
  it('sets the Veltrix session cookie with secure defaults', () => {
    const response = NextResponse.json({ ok: true });
    applySessionCookie(
      response,
      'opaque-session',
      new Date('2026-05-19T08:00:00.000Z'),
    );

    const cookie = response.cookies.get('veltrix_ads_session');

    expect(cookie?.value).toBe('opaque-session');
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('lax');
    expect(cookie?.path).toBe('/');
  });

  it('clears the Veltrix session cookie', () => {
    const response = NextResponse.json({ ok: true });
    clearSessionCookie(response);
    expect(response.cookies.get('veltrix_ads_session')?.value).toBe('');
  });
});
```

- [ ] **Step 2: Run the web test and confirm it fails**

Install the web test dependencies first:

```bash
npm install -w apps/web -D vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event
```

Add a script in `apps/web/package.json`:

```json
"test": "vitest run"
```

Add a root script in `package.json`:

```json
"test:web": "npm run test -w apps/web"
```

Run: `npm run test -w apps/web -- session-cookie.test.ts`

Expected: FAIL because `session-cookie.ts` and the Vitest config do not exist yet.

- [ ] **Step 3: Implement the web auth helpers and proxy routes**

Create the cookie helper:

```ts
import { NextResponse } from 'next/server';

export const SESSION_COOKIE_NAME = 'veltrix_ads_session';

export function applySessionCookie(
  response: NextResponse,
  token: string,
  expiresAt: Date,
) {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV !== 'development',
    path: '/',
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV !== 'development',
    path: '/',
    expires: new Date(0),
  });
}
```

Create the server auth helper surface:

```ts
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME } from './session-cookie';

const apiBaseUrl =
  process.env.VELTRIX_ADS_API_URL?.replace(/\/$/, '') ?? 'http://localhost:4001';

export async function getServerAuthHeaders() {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;

  if (sessionToken) {
    return { 'x-veltrix-session-token': sessionToken };
  }

  const demoUserEmail = process.env.VELTRIX_ADS_DEMO_USER_EMAIL;

  if (process.env.NODE_ENV !== 'production' && demoUserEmail) {
    return { 'x-veltrix-user-email': demoUserEmail };
  }

  return null;
}

export async function getOptionalSession() {
  const headers = await getServerAuthHeaders();

  if (!headers) {
    return null;
  }

  const response = await fetch(`${apiBaseUrl}/auth/session`, {
    headers,
    cache: 'no-store',
  });

  if (!response.ok) {
    return null;
  }

  return response.json();
}

export async function requireAppSession() {
  const session = await getOptionalSession();

  if (!session) {
    redirect('/login');
  }

  return session;
}
```

Create the login proxy route pattern:

```ts
import { NextResponse } from 'next/server';
import { applySessionCookie } from '@/lib/auth/session-cookie';

export async function POST(request: Request) {
  const body = await request.json();
  const response = await fetch(`${apiBaseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });

  const payload = await response.json();

  if (!response.ok) {
    return NextResponse.json(payload, { status: response.status });
  }

  const nextResponse = NextResponse.json(payload.access, { status: 200 });
  applySessionCookie(nextResponse, payload.session.token, new Date(payload.session.expiresAt));
  return nextResponse;
}
```

Use the same pattern for `register`, `logout`, and `session`. `logout` reads the cookie, forwards it as `x-veltrix-session-token`, revokes the API session, then clears the cookie.

- [ ] **Step 4: Run the web auth helper tests**

Run:

```bash
npm run test -w apps/web -- session-cookie.test.ts
npm run test -w apps/web -- server-auth.test.ts
```

Expected: PASS

- [ ] **Step 5: Create a checkpoint commit**

Run:

```bash
git rev-parse --is-inside-work-tree
git add package.json apps/web/package.json apps/web/vitest.config.ts apps/web/src/test/setup.ts apps/web/src/lib/auth/session-cookie.ts apps/web/src/lib/auth/session-cookie.test.ts apps/web/src/lib/auth/server-auth.ts apps/web/src/lib/auth/server-auth.test.ts apps/web/src/app/api/auth/register/route.ts apps/web/src/app/api/auth/login/route.ts apps/web/src/app/api/auth/logout/route.ts apps/web/src/app/api/auth/session/route.ts
git commit -m "feat(web): add session cookie helpers and auth proxy routes"
```

Expected: the first command prints `true`; if it prints `false`, note the skipped commit in your task log and continue.

### Task 5: Build The Login And Signup Experience

**Files:**
- Create: `apps/web/src/app/login/page.tsx`
- Create: `apps/web/src/app/login/login-form.tsx`
- Create: `apps/web/src/app/login/login-form.test.tsx`
- Create: `apps/web/src/app/signup/page.tsx`
- Create: `apps/web/src/app/signup/signup-form.tsx`
- Create: `apps/web/src/app/signup/signup-form.test.tsx`
- Modify: `apps/web/src/app/layout.tsx`
- Modify: `apps/web/src/app/globals.css`

- [ ] **Step 1: Write the failing login form test**

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { LoginForm } from './login-form';

describe('LoginForm', () => {
  it('posts credentials to the Next auth proxy', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ user: { email: 'founder@veltrix.io' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    ) as typeof fetch;

    render(<LoginForm />);

    await user.type(screen.getByLabelText(/email/i), 'founder@veltrix.io');
    await user.type(screen.getByLabelText(/password/i), 'supersecret');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
```

- [ ] **Step 2: Run the login form test and confirm it fails**

Run: `npm run test -w apps/web -- login-form.test.tsx`

Expected: FAIL because `login-form.tsx` does not exist.

- [ ] **Step 3: Implement the auth pages and shared interaction flow**

Create the login page:

```tsx
import { redirect } from 'next/navigation';
import { getOptionalSession } from '@/lib/auth/server-auth';
import { LoginForm } from './login-form';

export default async function LoginPage() {
  const session = await getOptionalSession();

  if (session) {
    redirect('/');
  }

  return <LoginForm />;
}
```

Create the login form:

```tsx
'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(formData: FormData) {
    setIsPending(true);
    setError(null);

    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: formData.get('email'),
        password: formData.get('password'),
      }),
    });

    if (!response.ok) {
      const payload = await response.json();
      setError(payload.message ?? 'Unable to sign in.');
      setIsPending(false);
      return;
    }

    router.replace('/');
    router.refresh();
  }

  return (
    <form action={handleSubmit} className="space-y-5">
      <label className="block text-sm text-slate-200">
        Email
        <input name="email" type="email" className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3" />
      </label>
      <label className="block text-sm text-slate-200">
        Password
        <input name="password" type="password" className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3" />
      </label>
      {error ? <p className="text-sm text-[#ff9b8c]">{error}</p> : null}
      <button disabled={isPending} className="rounded-full bg-[#8ef2de] px-5 py-3 text-sm font-medium text-slate-950">
        {isPending ? 'Signing in...' : 'Log in'}
      </button>
    </form>
  );
}
```

Mirror the same structure for signup, changing the endpoint to `/api/auth/register` and adding the optional `displayName` field. Update `layout.tsx` and `globals.css` so auth pages share the same typography and atmospheric background instead of looking disconnected from the operator shell.

- [ ] **Step 4: Run the auth UI tests**

Run:

```bash
npm run test -w apps/web -- login-form.test.tsx
npm run test -w apps/web -- signup-form.test.tsx
```

Expected: both commands PASS.

- [ ] **Step 5: Create a checkpoint commit**

Run:

```bash
git rev-parse --is-inside-work-tree
git add apps/web/src/app/login/page.tsx apps/web/src/app/login/login-form.tsx apps/web/src/app/login/login-form.test.tsx apps/web/src/app/signup/page.tsx apps/web/src/app/signup/signup-form.tsx apps/web/src/app/signup/signup-form.test.tsx apps/web/src/app/layout.tsx apps/web/src/app/globals.css
git commit -m "feat(web): add login and signup experience"
```

Expected: the first command prints `true`; if it prints `false`, note the skipped commit in your task log and continue.

### Task 6: Gate The Private App Shell And Replace Demo-Email Fetching With Session-Aware Fetching

**Files:**
- Modify: `apps/web/src/lib/veltrix-data.ts`
- Modify: `apps/web/src/app/page.tsx`
- Modify: `apps/web/src/app/campaigns/new/page.tsx`
- Modify: `apps/web/src/app/campaigns/[slug]/page.tsx`
- Modify: `apps/web/src/app/ops/page.tsx`
- Modify: `apps/web/src/app/marketplace/[slug]/page.tsx`
- Modify: `apps/web/src/app/api/campaigns/proxy.ts`
- Modify: `apps/web/src/app/api/ops/proxy.ts`

- [ ] **Step 1: Write the failing server-auth redirect test**

```ts
import { cookies } from 'next/headers';
import { vi } from 'vitest';
import { getServerAuthHeaders } from './server-auth';

vi.mock('next/headers', () => ({
  cookies: vi.fn(),
}));

describe('getServerAuthHeaders', () => {
  it('prefers the session cookie over the demo email header', async () => {
    vi.mocked(cookies).mockResolvedValue({
      get: (name: string) =>
        name === 'veltrix_ads_session'
          ? { name, value: 'opaque-session' }
          : undefined,
    } as Awaited<ReturnType<typeof cookies>>);

    process.env.VELTRIX_ADS_DEMO_USER_EMAIL = 'founder@veltrix.io';

    await expect(getServerAuthHeaders()).resolves.toEqual({
      'x-veltrix-session-token': 'opaque-session',
    });
  });
});
```

- [ ] **Step 2: Run the server-auth test and confirm it fails**

Run: `npm run test -w apps/web -- server-auth.test.ts`

Expected: FAIL until the helper reads cookies and prefers the real session token.

- [ ] **Step 3: Rewire protected pages and proxy routes**

Update the page-level guards:

```tsx
import { requireAppSession } from '@/lib/auth/server-auth';
import { getDashboardData } from '@/lib/veltrix-data';

export default async function Home() {
  await requireAppSession();
  const { workspace, campaigns, catalog, marketStats } = await getDashboardData();
  return <main>{/* existing UI */}</main>;
}
```

Update the campaign and ops mutation proxy pattern:

```ts
import { NextResponse } from 'next/server';
import { getServerAuthHeaders } from '@/lib/auth/server-auth';

export async function forwardCampaignMutation(request: Request, options: ForwardCampaignMutationOptions) {
  const authHeaders = await getServerAuthHeaders();

  if (!authHeaders) {
    return NextResponse.json({ message: 'Sign in to continue.' }, { status: 401 });
  }

  const body = await request.json();
  const response = await fetch(`${apiBaseUrl}${options.path}`, {
    method: options.method,
    headers: {
      'content-type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  });

  const payload = await response.json().catch(() => null);
  return NextResponse.json(payload, { status: response.status });
}
```

Update `veltrix-data.ts` so protected fetchers ask `getServerAuthHeaders()` for headers and public marketplace functions skip auth entirely. Keep `/marketplace/[slug]` public, but make the top-right back link conditional: signed-in users go to `/`, signed-out users go to `/login`.

- [ ] **Step 4: Run the web auth and regression checks**

Run:

```bash
npm run test -w apps/web -- server-auth.test.ts
npm run lint -w apps/web
npm run build -w apps/web
```

Expected: all commands PASS and the build completes without `VELTRIX_ADS_DEMO_USER_EMAIL` being required for normal signed-in usage.

- [ ] **Step 5: Create a checkpoint commit**

Run:

```bash
git rev-parse --is-inside-work-tree
git add apps/web/src/lib/veltrix-data.ts apps/web/src/app/page.tsx apps/web/src/app/campaigns/new/page.tsx apps/web/src/app/campaigns/[slug]/page.tsx apps/web/src/app/ops/page.tsx apps/web/src/app/marketplace/[slug]/page.tsx apps/web/src/app/api/campaigns/proxy.ts apps/web/src/app/api/ops/proxy.ts
git commit -m "feat(web): gate private routes with session auth"
```

Expected: the first command prints `true`; if it prints `false`, note the skipped commit in your task log and continue.

### Task 7: Update Docs, Environment Guidance, And Run End-To-End Verification

**Files:**
- Modify: `.env.example`
- Modify: `README.md`
- Modify: `package.json`

- [ ] **Step 1: Write the failing documentation checklist**

Use this checklist as the failing spec for the docs update:

```md
- README shows email/password signup and login as the default path
- README keeps /auth/bootstrap documented as a development fallback
- Root scripts mention web tests
- .env.example marks VELTRIX_ADS_DEMO_USER_EMAIL as optional for local fallback only
```

- [ ] **Step 2: Run the repo verification commands before the docs change**

Run:

```bash
npm run lint
npm run test
npm run build
```

Expected: one or more commands fail until the auth and web test changes are finished. Capture the exact failures in the task log so the final run can prove they were fixed.

- [ ] **Step 3: Update the docs and scripts**

Update `.env.example`:

```env
WEB_PORT=3000
API_PORT=4001
CORS_ORIGIN=http://localhost:3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/veltrix_ads
REDIS_URL=redis://localhost:6379
VELTRIX_ADS_API_URL=http://localhost:4001
# Optional in local development only. Used when you want bootstrap header access without a real session yet.
VELTRIX_ADS_DEMO_USER_EMAIL=founder@veltrix.io
```

Update the root test scripts:

```json
"test": "npm run test -w apps/api && npm run test:web",
"test:web": "npm run test -w apps/web"
```

Update the README quickstart:

```md
## Email auth flow

1. Start Postgres and Redis with Docker.
2. Run `npm run setup:local`.
3. Start the stack with `npm run dev`.
4. Open `http://localhost:3000/signup`.
5. Create a user with email and password.
6. After sign-in, the private dashboard, campaign builder, and ops console are available.

## Development bootstrap fallback

`POST /auth/bootstrap` and `x-veltrix-user-email` remain available in local development while onboarding and account settings are still under construction.
```

- [ ] **Step 4: Run the full verification pass**

Run:

```bash
npm run prisma:generate -w apps/api
npm run lint
npm run test
npm run build
```

Expected: every command PASSes. After the CLI checks pass, run the app with `npm run dev`, create an account through `/signup`, refresh the dashboard to confirm session restore, then use the logout flow and confirm the next request lands back on `/login`.

- [ ] **Step 5: Create the final checkpoint commit**

Run:

```bash
git rev-parse --is-inside-work-tree
git add .env.example README.md package.json
git commit -m "docs: document email auth flow"
```

Expected: the first command prints `true`; if it prints `false`, note the skipped commit in your task log and continue.

## Self-Review

### Spec Coverage

- Self-serve `sign up`: covered by Task 2 and Task 5.
- Self-serve `log in`: covered by Task 2 and Task 5.
- `log out`: covered by Task 2, Task 3, and Task 4.
- Server-validated session restore on refresh: covered by Task 2, Task 4, and Task 6.
- One account can later own or join multiple workspaces: preserved by keeping `User` as the primary identity and leaving memberships untouched in Task 1 and Task 2.
- Clean migration path away from dev-header auth: covered by Task 3, Task 4, Task 6, and Task 7.
- Protected private shell with public marketplace detail page: covered by Task 6.
- Error handling with safe user-facing messages: covered by Task 2 and Task 4.
- Security baseline with hashed passwords, hashed session tokens, `httpOnly` cookies, logout revocation, and expiry enforcement: covered by Task 1, Task 2, and Task 4.

### Placeholder Scan

- No `TODO`, `TBD`, or "implement later" markers remain.
- Every task contains explicit file paths, commands, and code snippets.
- Every verification step names the exact command to run.

### Type Consistency

- `veltrix_ads_session` is the only cookie name used in the plan.
- `x-veltrix-session-token` is the only session-forwarding header used in the plan.
- `SessionEnvelope` always returns `{ access, session }`.
- `requireAppSession()` always returns the access context or redirects to `/login`.
