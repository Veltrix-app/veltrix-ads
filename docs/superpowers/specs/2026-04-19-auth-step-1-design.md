# Veltrix Ads Step 1 Design: Email And Password Auth

## Context

Veltrix Ads currently uses a bootstrap development auth flow:

- `POST /auth/bootstrap` creates a user and owner organization
- protected routes trust `x-veltrix-user-email` or `x-veltrix-user-id`
- the web app can render fallback shells without a real signed-in user flow

That was useful for early product work, but the next product phase needs a real user entrypoint:

- users must be able to sign up themselves
- users must be able to log in and come back later
- one user must be able to own or join multiple workspaces over time
- later onboarding, settings, and self-serve listing management must sit on top of a stable auth layer

This document covers only the first auth slice:

- email + password registration
- email + password login
- cookie-backed sessions
- authenticated web shell gating

## Goals

Step 1 must deliver:

1. self-serve `sign up`
2. self-serve `log in`
3. `log out`
4. server-validated session restore on refresh
5. one account that can later own or join multiple workspaces
6. a clean migration path away from dev-header auth

## Non-Goals

This step explicitly does not include:

- password reset
- email verification
- Google or social login
- portal SSO
- organization onboarding wizard
- account settings UI beyond showing the signed-in user
- invite acceptance flows

Those will come in later slices.

## Recommended Approach

Auth lives in `apps/api`, not in `apps/web`.

Why:

- Veltrix Ads stays a true standalone service
- session ownership remains in one backend domain
- future onboarding, settings, and workspaces can reuse the same session context
- the web app stays a presentation layer with thin proxy routes

The frontend will submit auth requests through Next route handlers in `apps/web/src/app/api/auth/*`, and those routes will forward to the API. The API will create and validate sessions. The web app will store only an opaque `httpOnly` cookie.

## User Model

`User` remains the primary identity record.

New fields added to `User`:

- `passwordHash: string | null`
- `passwordUpdatedAt: DateTime | null`
- `lastLoginAt: DateTime | null`

Notes:

- `passwordHash` is nullable to preserve compatibility with existing seed and bootstrap users during migration
- once the platform is fully migrated, every real interactive account should have a password hash

## Session Model

Add new model `AuthSession`.

Suggested fields:

- `id`
- `userId`
- `tokenHash`
- `expiresAt`
- `lastSeenAt`
- `createdAt`
- `revokedAt`
- `ipAddress: string | null`
- `userAgent: string | null`

Rules:

- the browser cookie stores a raw opaque token
- the database stores only a hash of that token
- logout revokes the current session
- expired or revoked sessions are rejected
- one user may hold multiple active sessions at once

This supports future features like "log out from all devices" without redesigning the auth layer.

## Cookie Strategy

Use one cookie:

- name: `veltrix_ads_session`

Cookie properties:

- `httpOnly: true`
- `sameSite: "lax"`
- `secure: false` in local dev, `true` outside local dev
- `path: "/"`
- finite expiration aligned with session expiry

Session duration recommendation for step 1:

- 30 days absolute expiry

This is simple enough for now and can be tightened later.

## Password Strategy

Use a strong password hash function in the API layer.

Recommendation:

- `argon2`

Fallback acceptable if needed:

- `bcrypt`

Validation baseline:

- email normalized to lowercase
- minimum password length: 8
- display name remains optional in step 1

Recommendation for step 1:

- email required
- password required
- display name optional

This keeps signup friction low.

## API Design

New API routes in `apps/api`:

### `POST /auth/register`

Request:

- `email`
- `password`
- `displayName?`

Behavior:

- normalize email
- reject if email already exists with a password account
- create `User`
- hash password
- create first `AuthSession`
- return access context and set-cookie metadata payload for the web proxy layer

### `POST /auth/login`

Request:

- `email`
- `password`

Behavior:

- look up user by normalized email
- require a stored password hash
- verify password
- update `lastLoginAt`
- create `AuthSession`
- return access context and set-cookie metadata payload for the web proxy layer

### `POST /auth/logout`

Behavior:

- resolve current session from cookie-derived token
- revoke that session
- clear cookie

### `GET /auth/session`

Behavior:

- resolve current session token
- validate that the session is active
- load the current user and memberships
- return the same access context shape used by the app shell

## Web Design

New public routes in `apps/web`:

- `/login`
- `/signup`

New Next route handlers:

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/session`

The Next handlers will:

- receive form input from the client
- forward requests to `apps/api`
- read and write the `veltrix_ads_session` cookie server-side
- keep raw session tokens out of browser JavaScript

## Web Gating Behavior

Protected product surfaces should require a session:

- `/`
- `/campaigns/*`
- `/ops`
- later `/settings`, `/onboarding`, `/workspace/*`

Public surfaces remain open:

- `/login`
- `/signup`
- public marketplace detail pages may remain public if desired later

Step 1 recommendation:

- keep `/marketplace/[slug]` public
- gate the operator application shell and private management routes

The web shell should redirect:

- unauthenticated users from protected pages to `/login`
- authenticated users away from `/login` and `/signup` back to `/`

## Migration Plan

Do not remove bootstrap auth immediately.

Phase order:

1. add `passwordHash` and `AuthSession`
2. implement register, login, logout, and session routes
3. add Next auth proxy routes and login/signup UI
4. gate the app shell using cookie-backed session checks
5. keep dev-header auth available for local bootstrap and testing only
6. later reduce or remove header auth once onboarding and settings are live

This avoids breaking the current campaign and ops flows while auth is being introduced.

## Error Handling

User-facing auth errors must stay generic and safe.

Examples:

- register with existing email: `An account with this email already exists.`
- wrong login credentials: `Invalid email or password.`
- expired session: treat as signed out
- missing password hash on migrated bootstrap account: `This account is not ready for password login yet.`

Internal details should stay in logs, not in the UI.

## Security Baseline

Step 1 must include:

- hashed passwords only
- opaque session token hashing in storage
- cookie-based auth, not localStorage tokens
- session revocation on logout
- expired session rejection
- email normalization

Step 1 may defer:

- brute-force rate limiting
- CSRF hardening beyond `sameSite=lax`
- password reset tokens
- suspicious login telemetry

Those should be next-tier hardening items after the first working slice.

## Test Plan

API tests:

- register creates user and session
- login succeeds with valid credentials
- login fails with wrong password
- session route returns authenticated user for active session
- logout revokes session
- revoked session no longer authenticates

Web tests:

- signup page submits through proxy
- login page submits through proxy
- protected routes redirect when signed out
- auth routes redirect when already signed in

Regression coverage:

- existing campaign and marketplace routes still work once authenticated
- dev fallback mode still renders if local infrastructure is incomplete

## Acceptance Criteria

Step 1 is done when:

1. a new user can create an account with email and password
2. that user can log in again later
3. the app remembers the session with a secure cookie
4. protected app pages require login
5. logout clears the session
6. the architecture still supports multiple future workspaces under one user

## Immediate Follow-On

After this step, the next implementation slice should be:

1. onboarding per workspace type
2. account settings
3. self-serve listing management

Those should all build on top of the auth and session context introduced here.
