# Veltrix Ads Web

Next.js UI for Veltrix Ads. This app uses the shared session cookie flow for private routes, while the public marketplace detail page remains public.

Local auth pages are:
- `/signup`
- `/login`

If you intentionally want to use the local dev-header fallback shell instead of session auth, set `VELTRIX_ENABLE_DEV_AUTH=true` and `VELTRIX_ADS_DEMO_USER_EMAIL` in your local env. Leave both unset for the default email/password flow.

For local setup, database access, and seed commands, use the repo root README. This file only covers the web app surface.
