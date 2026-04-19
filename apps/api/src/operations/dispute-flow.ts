import { DisputePriority, DisputeStatus, PayoutStatus } from '@prisma/client';

export type DisputeResolutionAction = 'INVESTIGATE' | 'RELEASE' | 'REFUND';

export function beginDisputeCase(
  target: {
    amount: number;
    payoutStatus: PayoutStatus;
    listingTitle: string;
    campaignTitle: string;
  },
  input: {
    note: string | null;
  },
) {
  return {
    status: DisputeStatus.OPEN,
    priority:
      target.amount >= 5000 || target.payoutStatus === PayoutStatus.RELEASED
        ? DisputePriority.HIGH
        : target.amount >= 1500
          ? DisputePriority.MEDIUM
          : DisputePriority.LOW,
    title: `Dispute / ${target.listingTitle} / ${target.campaignTitle}`,
    description: input.note,
  };
}

export function resolveDisputeCase(action: DisputeResolutionAction) {
  switch (action) {
    case 'INVESTIGATE':
      return {
        status: DisputeStatus.INVESTIGATING,
        financeAction: null,
      };
    case 'RELEASE':
      return {
        status: DisputeStatus.RESOLVED_RELEASED,
        financeAction: 'RELEASE' as const,
      };
    case 'REFUND':
      return {
        status: DisputeStatus.RESOLVED_REFUNDED,
        financeAction: 'REFUND' as const,
      };
  }
}
