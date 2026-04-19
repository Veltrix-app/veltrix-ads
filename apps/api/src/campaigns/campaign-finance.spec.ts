import {
  EscrowStatus,
  PayoutStatus,
  ProofStatus,
  SubmissionStatus,
} from '@prisma/client';
import {
  applyFinanceAction,
  findReleaseCandidate,
  syncPayoutStatus,
  type FinanceAction,
  type TargetFinanceState,
} from './campaign-finance';

function createFinanceState(
  overrides: Partial<TargetFinanceState> = {},
): TargetFinanceState {
  return {
    amount: 1450,
    currency: 'USD',
    escrow: {
      status: EscrowStatus.PENDING,
      note: null,
      fundedAt: null,
      heldAt: null,
      releasedAt: null,
      disputedAt: null,
      refundedAt: null,
    },
    payout: {
      status: PayoutStatus.PENDING,
      note: null,
      readyAt: null,
      heldAt: null,
      releasedAt: null,
      disputedAt: null,
      refundedAt: null,
      releaseSubmissionId: null,
    },
    submissions: [],
    ...overrides,
  };
}

function createApprovedSubmission(
  overrides: Partial<TargetFinanceState['submissions'][number]> = {},
): TargetFinanceState['submissions'][number] {
  return {
    id: 'submission-approved',
    status: SubmissionStatus.APPROVED,
    submittedAt: new Date('2026-04-19T10:00:00.000Z'),
    proofs: [
      {
        id: 'proof-1',
        status: ProofStatus.VERIFIED,
      },
      {
        id: 'proof-2',
        status: ProofStatus.VERIFIED,
      },
    ],
    ...overrides,
  };
}

describe('campaign-finance', () => {
  it('finds the most recent approved submission with fully verified proofs', () => {
    const candidate = findReleaseCandidate([
      createApprovedSubmission({
        id: 'older-approved',
        submittedAt: new Date('2026-04-18T10:00:00.000Z'),
      }),
      createApprovedSubmission({
        id: 'latest-approved',
        submittedAt: new Date('2026-04-19T10:00:00.000Z'),
      }),
      createApprovedSubmission({
        id: 'rejected-proof',
        submittedAt: new Date('2026-04-20T10:00:00.000Z'),
        proofs: [
          {
            id: 'proof-3',
            status: ProofStatus.REJECTED,
          },
        ],
      }),
    ]);

    expect(candidate?.id).toBe('latest-approved');
  });

  it('moves payout to ready when escrow is funded and a releasable submission exists', () => {
    const now = new Date('2026-04-19T11:00:00.000Z');

    const nextPayout = syncPayoutStatus(
      createFinanceState({
        escrow: {
          status: EscrowStatus.FUNDED,
          note: null,
          fundedAt: new Date('2026-04-19T09:00:00.000Z'),
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
        },
        submissions: [createApprovedSubmission()],
      }),
      now,
    );

    expect(nextPayout.status).toBe(PayoutStatus.READY);
    expect(nextPayout.readyAt).toEqual(now);
  });

  it('keeps payout pending while proofs are still incomplete', () => {
    const nextPayout = syncPayoutStatus(
      createFinanceState({
        escrow: {
          status: EscrowStatus.FUNDED,
          note: null,
          fundedAt: new Date('2026-04-19T09:00:00.000Z'),
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
        },
        submissions: [
          createApprovedSubmission({
            proofs: [
              {
                id: 'proof-pending',
                status: ProofStatus.PENDING,
              },
            ],
          }),
        ],
      }),
      new Date('2026-04-19T11:00:00.000Z'),
    );

    expect(nextPayout.status).toBe(PayoutStatus.PENDING);
    expect(nextPayout.readyAt).toBeNull();
  });

  it.each<{
    action: FinanceAction;
    expectedEscrow: EscrowStatus;
    expectedPayout: PayoutStatus;
  }>([
    {
      action: 'HOLD',
      expectedEscrow: EscrowStatus.HELD,
      expectedPayout: PayoutStatus.HELD,
    },
    {
      action: 'DISPUTE',
      expectedEscrow: EscrowStatus.DISPUTED,
      expectedPayout: PayoutStatus.DISPUTED,
    },
    {
      action: 'REFUND',
      expectedEscrow: EscrowStatus.REFUNDED,
      expectedPayout: PayoutStatus.REFUNDED,
    },
  ])(
    'applies the $action action across escrow and payout state',
    ({ action, expectedEscrow, expectedPayout }) => {
      const nextState = applyFinanceAction(
        createFinanceState({
          escrow: {
            status: EscrowStatus.FUNDED,
            note: null,
            fundedAt: new Date('2026-04-19T09:00:00.000Z'),
            heldAt: null,
            releasedAt: null,
            disputedAt: null,
            refundedAt: null,
          },
          payout: {
            status: PayoutStatus.READY,
            note: null,
            readyAt: new Date('2026-04-19T10:00:00.000Z'),
            heldAt: null,
            releasedAt: null,
            disputedAt: null,
            refundedAt: null,
            releaseSubmissionId: null,
          },
          submissions: [createApprovedSubmission()],
        }),
        {
          action,
          note: 'Operator action',
          at: new Date('2026-04-19T12:00:00.000Z'),
        },
      );

      expect(nextState.escrow.status).toBe(expectedEscrow);
      expect(nextState.payout.status).toBe(expectedPayout);
      expect(nextState.escrow.note).toBe('Operator action');
      expect(nextState.payout.note).toBe('Operator action');
    },
  );

  it('releases payout against the releasable submission', () => {
    const nextState = applyFinanceAction(
      createFinanceState({
        escrow: {
          status: EscrowStatus.FUNDED,
          note: null,
          fundedAt: new Date('2026-04-19T09:00:00.000Z'),
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
        },
        payout: {
          status: PayoutStatus.READY,
          note: null,
          readyAt: new Date('2026-04-19T10:00:00.000Z'),
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
          releaseSubmissionId: null,
        },
        submissions: [createApprovedSubmission()],
      }),
      {
        action: 'RELEASE',
        note: 'Release approved',
        at: new Date('2026-04-19T12:00:00.000Z'),
      },
    );

    expect(nextState.escrow.status).toBe(EscrowStatus.RELEASED);
    expect(nextState.payout.status).toBe(PayoutStatus.RELEASED);
    expect(nextState.payout.releaseSubmissionId).toBe('submission-approved');
  });

  it('rejects payout release until escrow is funded and proofs are verified', () => {
    expect(() =>
      applyFinanceAction(
        createFinanceState({
          submissions: [
            createApprovedSubmission({
              proofs: [
                {
                  id: 'proof-pending',
                  status: ProofStatus.PENDING,
                },
              ],
            }),
          ],
        }),
        {
          action: 'RELEASE',
          note: null,
          at: new Date('2026-04-19T12:00:00.000Z'),
        },
      ),
    ).toThrow('Payout can only be released');
  });
});
