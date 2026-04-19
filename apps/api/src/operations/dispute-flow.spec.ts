import { DisputePriority, DisputeStatus, PayoutStatus } from '@prisma/client';
import {
  beginDisputeCase,
  resolveDisputeCase,
  type DisputeResolutionAction,
} from './dispute-flow';

describe('dispute-flow', () => {
  it('opens a high priority dispute for a released high-value payout lane', () => {
    const dispute = beginDisputeCase(
      {
        amount: 5200,
        payoutStatus: PayoutStatus.RELEASED,
        listingTitle: 'Explainer Series',
        campaignTitle: 'Genesis Week',
      },
      {
        note: 'Creator claims delivery never went live.',
      },
    );

    expect(dispute.status).toBe(DisputeStatus.OPEN);
    expect(dispute.priority).toBe(DisputePriority.HIGH);
    expect(dispute.title).toContain('Explainer Series');
  });

  it.each<{
    action: DisputeResolutionAction;
    status: DisputeStatus;
    financeAction: 'RELEASE' | 'REFUND' | null;
  }>([
    {
      action: 'INVESTIGATE',
      status: DisputeStatus.INVESTIGATING,
      financeAction: null,
    },
    {
      action: 'RELEASE',
      status: DisputeStatus.RESOLVED_RELEASED,
      financeAction: 'RELEASE',
    },
    {
      action: 'REFUND',
      status: DisputeStatus.RESOLVED_REFUNDED,
      financeAction: 'REFUND',
    },
  ])(
    'maps $action to the expected dispute transition',
    ({ action, status, financeAction }) => {
      const resolution = resolveDisputeCase(action);

      expect(resolution.status).toBe(status);
      expect(resolution.financeAction).toBe(financeAction);
    },
  );
});
