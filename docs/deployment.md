# Hosted Deployment

This repository is ready to ship as a split stack:

- `apps/web` on Vercel
- `apps/api` on Railway
- `apps/worker` on Railway
- Postgres on Supabase
- Redis on Upstash

## 1. GitHub

Source of truth:

- Repository: `https://github.com/Veltrix-app/veltrix-ads`
- Branch: `main`

## 2. Supabase

Create a new Supabase project first. Then create a dedicated Prisma database user in the SQL editor before running migrations:

```sql
create user prisma with password 'replace_me';
grant usage on schema public to prisma;
grant create on schema public to prisma;
grant all on all tables in schema public to prisma;
grant all on all routines in schema public to prisma;
grant all on all sequences in schema public to prisma;
alter default privileges for role postgres in schema public grant all on tables to prisma;
alter default privileges for role postgres in schema public grant all on routines to prisma;
alter default privileges for role postgres in schema public grant all on sequences to prisma;
```

Connection strings to copy from Supabase:

- `DATABASE_URL`: use the Supavisor session pooler string on port `5432`
- `DIRECT_URL`: use the same session pooler string initially

Example shape:

```bash
postgres://prisma.<project-ref>:<password>@<region>.pooler.supabase.com:5432/postgres
```

## 3. Upstash Redis

Create a Redis database and copy the TLS connection string:

```bash
REDIS_URL=rediss://default:<password>@<host>:6379
```

## 4. Railway API Service

Create a Railway project from the GitHub repository and import the monorepo. Railway automatically stages deployable npm workspace packages in JavaScript monorepos, so you should get separate services for `apps/api` and `apps/worker`.

For the API service:

- Root package: `apps/api`
- Public domain: generate one under Networking
- Healthcheck path: `/health`

Environment variables:

```bash
NODE_ENV=production
PORT=8080
API_PORT=8080
CORS_ORIGIN=https://ads.veltrix.io
DATABASE_URL=<supabase session pooler url>
DIRECT_URL=<supabase session pooler url>
REDIS_URL=<upstash redis url>
VELTRIX_ENABLE_DEV_AUTH=false
```

Deploy command flow:

- Build: `npm run build`
- Start: `npm run start:prod`

Then run migrations against the live database:

```bash
npm run prisma:migrate:deploy
```

Seed only once if you intentionally want demo data in the hosted environment:

```bash
npm run prisma:seed
```

## 5. Railway Worker Service

For the worker service:

- Root package: `apps/worker`
- No public domain required

Environment variables:

```bash
NODE_ENV=production
REDIS_URL=<upstash redis url>
```

Deploy command flow:

- Build: `npm run build`
- Start: `npm run start`

## 6. Vercel Web Project

Create a Vercel project for `apps/web` from the same GitHub repository.

Recommended settings:

- Framework: Next.js
- Root Directory: `apps/web`
- Node version: `22.x`

Environment variables:

```bash
NODE_ENV=production
VELTRIX_ADS_API_URL=https://<railway-api-domain>
VELTRIX_ENABLE_DEV_AUTH=false
```

If you want browser-safe calls from the Vercel frontend to work cleanly, add both the production and preview Vercel URLs to `CORS_ORIGIN` on the API.

## 7. Order of operations

Ship in this order:

1. Supabase
2. Upstash
3. Railway API
4. Railway Worker
5. Vercel Web
6. Custom domains

## 8. Smoke test

After the first hosted rollout:

1. Open the Vercel URL
2. Create an account via `/signup`
3. Log in via `/login`
4. Confirm `GET /auth/session` resolves through the web proxy
5. Open `/campaigns/new`
6. Open `/ops`
7. Confirm Railway API `/health` returns `200`

## Notes

- Keep `VELTRIX_ENABLE_DEV_AUTH=false` in all hosted environments.
- The current finance provider is still `LOCAL_MOCK`; hosted deploy gives you a real alpha environment, not final payments infrastructure.
- Do not seed production unless you explicitly want demo data visible in the workspace.
