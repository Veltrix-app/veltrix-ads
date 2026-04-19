# Veltrix Ads API

Nest API for Veltrix Ads. Password auth and session routes are available at `/auth/register`, `/auth/login`, `/auth/session`, and `/auth/logout`.

`/auth/bootstrap` and the dev headers are local-development fallback only, and they are disabled unless `VELTRIX_ENABLE_DEV_AUTH=true` is set outside production. For database setup and seed commands, use the repo root README and root-level scripts.
