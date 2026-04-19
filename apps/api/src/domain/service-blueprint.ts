export const serviceBlueprint = {
  productName: 'Veltrix Ads',
  service: 'veltrix-ads-api',
  version: '0.1.0',
  stage: 'bootstrap',
  boundedContext: 'ads-marketplace',
  integrationMode: 'portal-shell-with-independent-ads-domain',
  responsibilities: [
    'creator-listings',
    'campaign-management',
    'proof-validation',
    'payout-decisions',
    'reputation-and-fraud-signals',
  ],
  portalTouchpoints: [
    'single-sign-on',
    'organization-sync',
    'deep-links',
    'summary-metrics',
  ],
  nextMilestones: [
    'auth-and-org-access',
    'listing-catalog',
    'campaign-creation',
    'proof-review',
    'payout-release',
  ],
} as const;

export type ServiceBlueprint = typeof serviceBlueprint;
