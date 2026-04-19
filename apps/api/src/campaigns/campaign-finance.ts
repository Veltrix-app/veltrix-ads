import {
  EscrowStatus,
  PayoutStatus,
  ProofStatus,
  SubmissionStatus,
} from '@prisma/client';

export type FinanceAction = 'FUND' | 'HOLD' | 'RELEASE' | 'DISPUTE' | 'REFUND';

export type FinanceProofState = {
  id: string;
  status: ProofStatus;
};

export type FinanceSubmissionState = {
  id: string;
  status: SubmissionStatus;
  submittedAt: Date;
  proofs: FinanceProofState[];
};

export type EscrowSnapshot = {
  status: EscrowStatus;
  note: string | null;
  fundedAt: Date | null;
  heldAt: Date | null;
  releasedAt: Date | null;
  disputedAt: Date | null;
  refundedAt: Date | null;
};

export type PayoutSnapshot = {
  status: PayoutStatus;
  note: string | null;
  readyAt: Date | null;
  heldAt: Date | null;
  releasedAt: Date | null;
  disputedAt: Date | null;
  refundedAt: Date | null;
  releaseSubmissionId: string | null;
};

export type TargetFinanceState = {
  amount: number;
  currency: string;
  escrow: EscrowSnapshot;
  payout: PayoutSnapshot;
  submissions: FinanceSubmissionState[];
};

export type FinanceActionInput = {
  action: FinanceAction;
  note: string | null;
  at: Date;
};

export function findReleaseCandidate(submissions: FinanceSubmissionState[]) {
  return submissions
    .filter(
      (submission) =>
        submission.status === SubmissionStatus.APPROVED &&
        submission.proofs.length > 0 &&
        submission.proofs.every(
          (proof) => proof.status === ProofStatus.VERIFIED,
        ),
    )
    .sort(
      (left, right) => right.submittedAt.getTime() - left.submittedAt.getTime(),
    )[0];
}

export function syncPayoutStatus(
  state: TargetFinanceState,
  at: Date,
): PayoutSnapshot {
  const releaseCandidate = findReleaseCandidate(state.submissions);

  if (
    state.escrow.status === EscrowStatus.RELEASED ||
    state.payout.status === PayoutStatus.RELEASED
  ) {
    return {
      ...state.payout,
      status: PayoutStatus.RELEASED,
      releasedAt: state.payout.releasedAt ?? at,
    };
  }

  if (
    state.escrow.status === EscrowStatus.DISPUTED ||
    state.payout.status === PayoutStatus.DISPUTED
  ) {
    return {
      ...state.payout,
      status: PayoutStatus.DISPUTED,
      disputedAt: state.payout.disputedAt ?? at,
    };
  }

  if (
    state.escrow.status === EscrowStatus.REFUNDED ||
    state.payout.status === PayoutStatus.REFUNDED
  ) {
    return {
      ...state.payout,
      status: PayoutStatus.REFUNDED,
      refundedAt: state.payout.refundedAt ?? at,
    };
  }

  if (
    state.escrow.status === EscrowStatus.HELD ||
    state.payout.status === PayoutStatus.HELD
  ) {
    return {
      ...state.payout,
      status: PayoutStatus.HELD,
      heldAt: state.payout.heldAt ?? at,
    };
  }

  if (state.escrow.status === EscrowStatus.FUNDED && releaseCandidate) {
    return {
      ...state.payout,
      status: PayoutStatus.READY,
      readyAt: state.payout.readyAt ?? at,
    };
  }

  return {
    ...state.payout,
    status: PayoutStatus.PENDING,
    readyAt: null,
    releaseSubmissionId: null,
  };
}

export function applyFinanceAction(
  state: TargetFinanceState,
  input: FinanceActionInput,
) {
  switch (input.action) {
    case 'FUND': {
      const escrow: EscrowSnapshot = {
        ...state.escrow,
        status: EscrowStatus.FUNDED,
        fundedAt: input.at,
        note: input.note,
      };

      return {
        escrow,
        payout: syncPayoutStatus(
          {
            ...state,
            escrow,
          },
          input.at,
        ),
      };
    }
    case 'HOLD':
      return {
        escrow: {
          ...state.escrow,
          status: EscrowStatus.HELD,
          heldAt: input.at,
          note: input.note,
        },
        payout: {
          ...state.payout,
          status: PayoutStatus.HELD,
          heldAt: input.at,
          note: input.note,
        },
      };
    case 'DISPUTE':
      return {
        escrow: {
          ...state.escrow,
          status: EscrowStatus.DISPUTED,
          disputedAt: input.at,
          note: input.note,
        },
        payout: {
          ...state.payout,
          status: PayoutStatus.DISPUTED,
          disputedAt: input.at,
          note: input.note,
        },
      };
    case 'REFUND':
      return {
        escrow: {
          ...state.escrow,
          status: EscrowStatus.REFUNDED,
          refundedAt: input.at,
          note: input.note,
        },
        payout: {
          ...state.payout,
          status: PayoutStatus.REFUNDED,
          refundedAt: input.at,
          note: input.note,
        },
      };
    case 'RELEASE': {
      const releaseCandidate = findReleaseCandidate(state.submissions);

      if (
        !releaseCandidate ||
        (state.escrow.status !== EscrowStatus.FUNDED &&
          state.escrow.status !== EscrowStatus.HELD)
      ) {
        throw new Error(
          'Payout can only be released after escrow is funded and proofs are fully verified.',
        );
      }

      return {
        escrow: {
          ...state.escrow,
          status: EscrowStatus.RELEASED,
          releasedAt: input.at,
          note: input.note,
        },
        payout: {
          ...state.payout,
          status: PayoutStatus.RELEASED,
          releasedAt: input.at,
          note: input.note,
          releaseSubmissionId: releaseCandidate.id,
        },
      };
    }
  }
}
