export const queueCatalog = [
  {
    name: 'trust-score-refresh',
    purpose: 'Recalculate creator quality and listing rank signals.',
  },
  {
    name: 'campaign-notifications',
    purpose: 'Dispatch workflow notifications for advertisers, creators, and admins.',
  },
  {
    name: 'payout-release',
    purpose: 'Finalize validated payouts after approval or dispute resolution.',
  },
  {
    name: 'fraud-review',
    purpose: 'Evaluate suspicious campaign or creator activity for admin action.',
  },
] as const;
