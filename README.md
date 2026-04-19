# Veltrix Ads

Veltrix Ads is being built as an independent product next to the existing Veltrix portal. This repository owns the ads marketplace domain end to end: marketplace discovery, campaign operations, proof validation, payouts, reputation, and the async jobs around them.

## Structure

- `apps/web`: Next.js App Router frontend for advertisers, creators, and admins
- `apps/api`: NestJS API for marketplace, campaign, and payout workflows
- `apps/worker`: BullMQ-oriented worker bootstrap for scoring, notifications, fraud checks, and payout jobs
- `docs/architecture.md`: service boundaries, MVP scope, and platform decisions

## Local commands

```bash
npm install
npm run setup:local
npm run dev
```

Separate commands:

```bash
npm run dev:web
npm run dev:api
npm run dev:worker
```

Verification commands:

```bash
npm run test:web
npm run test
npm run lint
npm run build
```

Database helpers:

```bash
npm run db:generate
npm run db:migrate
npm run db:migrate:dev
npm run db:seed
npm run db:studio
```

## Local infrastructure

Use Docker to start Postgres and Redis:

```bash
docker compose -f docker-compose.local.yml up -d
```

Or use the bundled shortcut:

```bash
npm run setup:local
```

Environment values live in `.env.example`, and the repo now includes local ignored `.env` files for root, `apps/api`, and `apps/web` so the default dev ports work immediately.

- `VELTRIX_ADS_API_URL` should point the web app at the local API.
- `VELTRIX_ENABLE_DEV_AUTH` is local-only and defaults to `false`. Set it to `true` only when you intentionally want `/auth/bootstrap` or header-based fallback auth.
- `VELTRIX_ADS_DEMO_USER_EMAIL` is optional and local-only. Leave it unset for the default email/password signup and login flow.

## Local viewing modes

- `Fallback shell`: if Postgres or Redis is not running yet, `npm run dev` still gives you a browsable dashboard at `http://localhost:3000` using seeded UI data and short API timeouts.
- `Live demo data`: once Docker is up, run `npm run setup:local` to apply migrations and seed a full local workspace, campaigns, disputes, payouts, and finance events.

## Default auth flow

Email/password signup and login is the default local development path.

1. Start Postgres and Redis with Docker.
2. Put the values from `.env.example` into your local `.env` files.
3. Run `npm run setup:local`.
4. Start the stack with `npm run dev`.
5. Open `http://localhost:3000/signup` to create an operator account.
6. Use `http://localhost:3000/login` to sign in with that account.
7. Use the in-app logout flow or `POST /auth/logout` with a valid session token when you want to end the session.

Protected pages now require a real session-backed login. The demo-email fallback is only for broader local development paths when you intentionally opt into it.

## Local development fallback auth

The bootstrap endpoint and development auth header still exist as a local fallback when you need to unblock broader shell work without going through the full signup/login flow. This path is disabled unless you explicitly opt in with `VELTRIX_ENABLE_DEV_AUTH=true`, and it is not the default verification path for protected pages.

1. Start Postgres and Redis with Docker.
2. Put the values from `.env.example` into a local `.env`.
3. Enable the fallback only in your local `.env`:

```bash
VELTRIX_ENABLE_DEV_AUTH=true
```

4. Create your first Veltrix Ads account and organization:

```powershell
curl.exe -X POST "http://localhost:4001/auth/bootstrap" `
  -H "Content-Type: application/json" `
  -d "{\"email\":\"founder@veltrix.io\",\"displayName\":\"Veltrix Founder\",\"organizationName\":\"Veltrix Labs\",\"organizationType\":\"AGENCY\",\"createCreatorProfile\":true,\"creatorHandle\":\"veltrix\"}"
```

5. Access protected endpoints with a development auth header:

```powershell
curl.exe "http://localhost:4001/auth/session" `
  -H "x-veltrix-user-email: founder@veltrix.io"
```

6. If you explicitly want the local fallback shell behavior, point the web app at the API and set an optional demo user in your local `.env`:

```bash
VELTRIX_ADS_API_URL=http://localhost:4001
VELTRIX_ENABLE_DEV_AUTH=true
VELTRIX_ADS_DEMO_USER_EMAIL=founder@veltrix.io
```

Leave `VELTRIX_ADS_DEMO_USER_EMAIL` unset unless you are intentionally using that local-only fallback.

Auth and protected phase-1 endpoints:

- `POST /auth/bootstrap`
- `GET /auth/session`
- `POST /auth/logout`
- `GET /users/me`
- `PUT /users/me/creator-profile`
- `GET /organizations`
- `POST /organizations`
- `GET /organizations/:slug`
- `GET /marketplace/listings`
- `GET /marketplace/listings/:slug`
- `GET /marketplace/organizations/:organizationSlug/listings`
- `POST /marketplace/listings`
- `GET /campaigns`
- `GET /campaigns/:slug`
- `POST /campaigns`
- `PATCH /campaigns/:slug`
- `PATCH /campaigns/:slug/targets/:targetId`
- `PATCH /campaigns/:slug/targets/:targetId/finance`
- `POST /campaigns/:slug/submissions`
- `PATCH /campaigns/:slug/submissions/:submissionId`
- `PATCH /campaigns/:slug/submissions/:submissionId/proofs/:proofId`
- `GET /ops/overview`
- `PATCH /ops/disputes/:disputeId`

## UI surfaces

- `/`: operator dashboard with marketplace, campaign board, and local fallback shell
- `/campaigns/new`: interactive campaign builder
- `/campaigns/:slug`: campaign operations desk for finance, submissions, proofs, and reviews
- `/ops`: admin dispute queue, held targets, payout-ready queue, and finance event rail

## Build philosophy

- Veltrix Portal is an integration point, not the owner of this domain.
- Veltrix Ads owns its own web app, API, queue workers, and data lifecycle.
- Shared access with the portal should happen later through SSO, organization sync, deep links, and product-level entitlements instead of shared business tables.

## Hosted deployment path

The recommended production stack for the current codebase is:

- `GitHub` for source and deploy triggers
- `Supabase` for Postgres
- `Railway` for `apps/api` and `apps/worker`
- `Vercel` for `apps/web`
- `Upstash Redis` for worker queues

The repo now assumes:

- Node `22.x` across all apps
- `DATABASE_URL` and `DIRECT_URL` are both available for Prisma
- `apps/api` exposes `/health` for Railway healthchecks
- `apps/web` reads `VELTRIX_ADS_API_URL` so it can target the hosted API

Use [docs/deployment.md](docs/deployment.md) for the step-by-step hosted rollout sequence.
