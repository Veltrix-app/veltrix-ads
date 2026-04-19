# Veltrix Ads Architecture

## Product boundary

Veltrix Ads is a separate bounded context from the main Veltrix portal.

The portal may eventually provide:

- authentication handoff
- organization and subscription context
- top-level navigation into Ads

Veltrix Ads itself owns:

- creator listings and packages
- campaign briefs and target selection
- proof submission and validation
- escrow, payout decisions, and dispute handling
- ranking, reputation, and anti-fraud signals

## Initial system shape

### `apps/web`

Next.js App Router frontend for:

- advertiser workspace
- creator workspace
- admin operations

### `apps/api`

NestJS API for:

- campaign lifecycle orchestration
- listing and package management
- review and proof validation
- payout state transitions
- dispute operations and admin queues
- local mock finance event tracking

### `apps/worker`

Worker process for:

- queue consumers
- trust score refreshes
- notifications
- payout release jobs
- fraud checks

## Integration model with the portal

Keep integration narrow:

- SSO or token exchange for user access
- organization sync by external ID
- deep links from the portal into specific Ads screens
- events or APIs for summary metrics back to the portal

Avoid:

- shared marketplace tables
- portal-owned payout logic
- portal-driven campaign state transitions

## Phase 1 access model

Until portal SSO is connected, Veltrix Ads uses a bootstrap access layer:

- `POST /auth/bootstrap` creates the first user and owner organization membership
- `GET /auth/me` resolves access context from a development header
- protected routes currently use `x-veltrix-user-email` or `x-veltrix-user-id`

This keeps the domain isolated while letting us ship organization-aware product flows now.

## MVP scope

Build first:

1. users, organizations, creator profiles
2. listings and packages
3. campaigns and creator targeting
4. proof submission and approval
5. payout release and admin review
6. reputation and audit history

Wait until after MVP:

1. programmatic ad network
2. AI matching
3. wallet attribution
4. advanced automation

## Core entities

- `User`
- `Organization`
- `OrganizationMembership`
- `CreatorProfile`
- `Listing`
- `Package`
- `Campaign`
- `CampaignTarget`
- `Submission`
- `Proof`
- `Payout`
- `EscrowHold`
- `DisputeCase`
- `FinanceEvent`

## Initial API surface

- `POST /auth/bootstrap`
- `GET /auth/me`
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

## Suggested next build order

1. swap local mock finance provider for a real escrow/payment integration
2. add notifications and audit surfaces on top of finance events
3. connect portal SSO and organization sync
4. move worker jobs from bootstrap stubs into real async consumers
5. add moderation, reputation scoring, and analytics layers
