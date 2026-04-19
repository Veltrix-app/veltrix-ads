import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DisputeStatus,
  EscrowStatus,
  FinanceEventType,
  FinanceProvider,
  PayoutStatus,
  Prisma,
  ProofStatus,
  SubmissionStatus,
} from '@prisma/client';
import type { AccessContext } from '../auth/auth.types';
import {
  applyFinanceAction,
  syncPayoutStatus,
  type TargetFinanceState,
} from '../campaigns/campaign-finance';
import { PrismaService } from '../database/prisma.service';
import { resolveDisputeCase } from './dispute-flow';
import { UpdateDisputeCaseDto } from './dto/update-dispute-case.dto';

const openDisputeStatuses = [DisputeStatus.OPEN, DisputeStatus.INVESTIGATING];

@Injectable()
export class OperationsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(viewer: AccessContext, organizationSlug?: string) {
    const membership = this.resolveMembership(viewer, organizationSlug);

    const [disputes, payoutReadyTargets, heldTargets, recentEvents] =
      await Promise.all([
        this.prisma.disputeCase.findMany({
          where: {
            status: {
              in: openDisputeStatuses,
            },
            campaignTarget: {
              campaign: {
                organizationId: membership.organization.id,
              },
            },
          },
          include: operationsDisputeInclude,
          orderBy: [{ openedAt: 'desc' }],
        }),
        this.prisma.campaignTarget.findMany({
          where: {
            campaign: {
              organizationId: membership.organization.id,
            },
            payout: {
              status: PayoutStatus.READY,
            },
          },
          include: operationsTargetInclude,
          orderBy: [{ updatedAt: 'desc' }],
        }),
        this.prisma.campaignTarget.findMany({
          where: {
            campaign: {
              organizationId: membership.organization.id,
            },
            OR: [
              {
                payout: {
                  status: PayoutStatus.HELD,
                },
              },
              {
                escrowHold: {
                  status: EscrowStatus.HELD,
                },
              },
            ],
          },
          include: operationsTargetInclude,
          orderBy: [{ updatedAt: 'desc' }],
        }),
        this.prisma.financeEvent.findMany({
          where: {
            campaignTarget: {
              campaign: {
                organizationId: membership.organization.id,
              },
            },
          },
          include: operationsEventInclude,
          orderBy: [{ occurredAt: 'desc' }],
          take: 18,
        }),
      ]);

    const reviewQueue = await this.prisma.campaignTarget.findMany({
      where: {
        campaign: {
          organizationId: membership.organization.id,
        },
        OR: [
          {
            submissions: {
              some: {
                status: {
                  in: [
                    SubmissionStatus.DRAFT,
                    SubmissionStatus.SUBMITTED,
                    SubmissionStatus.REVISION_REQUESTED,
                  ],
                },
              },
            },
          },
          {
            submissions: {
              some: {
                proofs: {
                  some: {
                    status: ProofStatus.PENDING,
                  },
                },
              },
            },
          },
        ],
      },
      include: operationsTargetInclude,
      orderBy: [{ updatedAt: 'desc' }],
      take: 12,
    });

    return {
      organization: membership.organization,
      viewerRole: membership.role,
      providerMode: FinanceProvider.LOCAL_MOCK,
      note: 'Operations view is backed by the local mock escrow provider so disputes, holds, releases, and refunds can be rehearsed before a real processor is wired in.',
      summary: {
        openDisputes: disputes.filter(
          (item) => item.status === DisputeStatus.OPEN,
        ).length,
        investigatingDisputes: disputes.filter(
          (item) => item.status === DisputeStatus.INVESTIGATING,
        ).length,
        payoutReadyTargets: payoutReadyTargets.length,
        heldTargets: heldTargets.length,
        reviewQueueTargets: reviewQueue.length,
      },
      queues: {
        disputes: disputes.map((item) => this.mapDispute(item)),
        payoutReady: payoutReadyTargets.map((item) => this.mapTarget(item)),
        held: heldTargets.map((item) => this.mapTarget(item)),
        reviewQueue: reviewQueue.map((item) => this.mapTarget(item)),
        recentEvents: recentEvents.map((item) => this.mapEvent(item)),
      },
    };
  }

  async updateDispute(
    viewer: AccessContext,
    disputeId: string,
    input: UpdateDisputeCaseDto,
  ) {
    const dispute = await this.prisma.disputeCase.findUnique({
      where: { id: disputeId },
      include: {
        campaignTarget: {
          include: {
            campaign: true,
            listing: true,
            escrowHold: true,
            payout: true,
            submissions: {
              include: {
                proofs: true,
              },
            },
          },
        },
      },
    });

    if (!dispute) {
      throw new NotFoundException(`No dispute found for id "${disputeId}".`);
    }

    const membership = this.resolveMembershipByOrganizationId(
      viewer,
      dispute.campaignTarget.campaign.organizationId,
    );
    const resolution = resolveDisputeCase(input.action);
    const note = normalizeNullableText(input.note);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.disputeCase.update({
        where: { id: dispute.id },
        data: {
          status: resolution.status,
          priority: input.priority ?? dispute.priority,
          ...(resolution.financeAction
            ? {
                resolvedByUserId: viewer.user.id,
                resolvedAt: now,
                resolutionNote: note,
              }
            : {
                resolutionNote: note ?? dispute.resolutionNote,
              }),
        },
      });

      if (resolution.financeAction) {
        let nextFinanceState: ReturnType<typeof applyFinanceAction>;

        try {
          nextFinanceState = applyFinanceAction(
            buildTargetFinanceState(dispute.campaignTarget),
            {
              action: resolution.financeAction,
              note,
              at: now,
            },
          );
        } catch (error) {
          throw new BadRequestException(
            error instanceof Error
              ? error.message
              : 'Unable to resolve dispute.',
          );
        }

        await upsertEscrowHold(tx, dispute.campaignTarget.id, {
          provider:
            dispute.campaignTarget.escrowHold?.provider ??
            FinanceProvider.LOCAL_MOCK,
          amount: dispute.campaignTarget.quotedPrice ?? new Prisma.Decimal(0),
          currency:
            dispute.campaignTarget.currency ??
            dispute.campaignTarget.campaign.currency,
          ...nextFinanceState.escrow,
        });

        await upsertPayout(tx, dispute.campaignTarget.id, {
          provider:
            dispute.campaignTarget.payout?.provider ??
            FinanceProvider.LOCAL_MOCK,
          amount: dispute.campaignTarget.quotedPrice ?? new Prisma.Decimal(0),
          currency:
            dispute.campaignTarget.currency ??
            dispute.campaignTarget.campaign.currency,
          ...nextFinanceState.payout,
        });
      }

      await tx.financeEvent.create({
        data: {
          campaignTargetId: dispute.campaignTarget.id,
          actorUserId: viewer.user.id,
          disputeCaseId: dispute.id,
          provider:
            dispute.campaignTarget.payout?.provider ??
            dispute.campaignTarget.escrowHold?.provider ??
            FinanceProvider.LOCAL_MOCK,
          type:
            resolution.financeAction === 'RELEASE' ||
            resolution.financeAction === 'REFUND'
              ? FinanceEventType.DISPUTE_RESOLVED
              : FinanceEventType.DISPUTE_UPDATED,
          amount: dispute.campaignTarget.quotedPrice ?? new Prisma.Decimal(0),
          currency:
            dispute.campaignTarget.currency ??
            dispute.campaignTarget.campaign.currency,
          note,
          metadata: {
            disputeId: dispute.id,
            action: input.action,
            status: resolution.status,
          },
          occurredAt: now,
        },
      });
    });

    return this.getOverview(viewer, membership.organization.slug);
  }

  private mapTarget(target: OperationsTarget) {
    const activeDispute =
      target.disputes.find(
        (item) =>
          item.status === DisputeStatus.OPEN ||
          item.status === DisputeStatus.INVESTIGATING,
      ) ?? null;

    return {
      id: target.id,
      status: target.status,
      listingTitleSnapshot: target.listingTitleSnapshot,
      packageNameSnapshot: target.packageNameSnapshot,
      quotedPrice: target.quotedPrice?.toNumber() ?? 0,
      currency: target.currency ?? target.campaign.currency,
      campaign: {
        id: target.campaign.id,
        slug: target.campaign.slug,
        title: target.campaign.title,
        status: target.campaign.status,
      },
      listing: {
        id: target.listing.id,
        slug: target.listing.slug,
        title: target.listing.title,
        type: target.listing.type,
      },
      payout: {
        status: target.payout?.status ?? PayoutStatus.PENDING,
        provider: target.payout?.provider ?? FinanceProvider.LOCAL_MOCK,
        readyAt: target.payout?.readyAt ?? null,
        heldAt: target.payout?.heldAt ?? null,
        releasedAt: target.payout?.releasedAt ?? null,
        note: target.payout?.note ?? null,
      },
      escrow: {
        status: target.escrowHold?.status ?? EscrowStatus.PENDING,
        provider: target.escrowHold?.provider ?? FinanceProvider.LOCAL_MOCK,
        fundedAt: target.escrowHold?.fundedAt ?? null,
        heldAt: target.escrowHold?.heldAt ?? null,
        note: target.escrowHold?.note ?? null,
      },
      reviewQueue: {
        pendingSubmissions: target.submissions.filter(
          (submission) =>
            submission.status === SubmissionStatus.DRAFT ||
            submission.status === SubmissionStatus.SUBMITTED ||
            submission.status === SubmissionStatus.REVISION_REQUESTED,
        ).length,
        pendingProofs: target.submissions.reduce(
          (sum, submission) =>
            sum +
            submission.proofs.filter(
              (proof) => proof.status === ProofStatus.PENDING,
            ).length,
          0,
        ),
      },
      activeDispute: activeDispute ? this.mapDispute(activeDispute) : null,
    };
  }

  private mapDispute(dispute: OperationsDispute) {
    return {
      id: dispute.id,
      status: dispute.status,
      priority: dispute.priority,
      title: dispute.title,
      description: dispute.description,
      resolutionNote: dispute.resolutionNote,
      openedAt: dispute.openedAt,
      resolvedAt: dispute.resolvedAt,
      openedBy: dispute.openedByUser
        ? {
            id: dispute.openedByUser.id,
            email: dispute.openedByUser.email,
            displayName: dispute.openedByUser.displayName,
          }
        : null,
      target: {
        id: dispute.campaignTarget.id,
        campaignSlug: dispute.campaignTarget.campaign.slug,
        campaignTitle: dispute.campaignTarget.campaign.title,
        listingTitleSnapshot: dispute.campaignTarget.listingTitleSnapshot,
        quotedPrice: dispute.campaignTarget.quotedPrice?.toNumber() ?? 0,
        currency:
          dispute.campaignTarget.currency ??
          dispute.campaignTarget.campaign.currency,
        payoutStatus:
          dispute.campaignTarget.payout?.status ?? PayoutStatus.PENDING,
      },
    };
  }

  private mapEvent(event: OperationsEvent) {
    return {
      id: event.id,
      type: event.type,
      provider: event.provider,
      amount: event.amount.toNumber(),
      currency: event.currency,
      note: event.note,
      occurredAt: event.occurredAt,
      actor: event.actorUser
        ? {
            id: event.actorUser.id,
            email: event.actorUser.email,
            displayName: event.actorUser.displayName,
          }
        : null,
      disputeId: event.disputeCaseId,
      target: {
        id: event.campaignTarget.id,
        campaignSlug: event.campaignTarget.campaign.slug,
        campaignTitle: event.campaignTarget.campaign.title,
        listingTitleSnapshot: event.campaignTarget.listingTitleSnapshot,
      },
    };
  }

  private resolveMembership(viewer: AccessContext, organizationSlug?: string) {
    const membership =
      (organizationSlug
        ? viewer.organizations.find(
            (item) => item.organization.slug === organizationSlug,
          )
        : viewer.activeOrganization) ?? null;

    if (!membership) {
      throw new ForbiddenException(
        'No active organization available for operations access.',
      );
    }

    return membership;
  }

  private resolveMembershipByOrganizationId(
    viewer: AccessContext,
    organizationId: string,
  ) {
    const membership = viewer.organizations.find(
      (item) => item.organization.id === organizationId,
    );

    if (!membership) {
      throw new ForbiddenException('You do not have access to this dispute.');
    }

    return membership;
  }
}

const operationsTargetInclude =
  Prisma.validator<Prisma.CampaignTargetInclude>()({
    campaign: {
      select: {
        id: true,
        slug: true,
        title: true,
        status: true,
        currency: true,
      },
    },
    listing: {
      select: {
        id: true,
        slug: true,
        title: true,
        type: true,
      },
    },
    escrowHold: true,
    payout: true,
    disputes: {
      where: {
        status: {
          in: openDisputeStatuses,
        },
      },
      include: {
        campaignTarget: {
          include: {
            campaign: {
              select: {
                slug: true,
                title: true,
                currency: true,
              },
            },
            payout: true,
          },
        },
        openedByUser: {
          select: {
            id: true,
            email: true,
            displayName: true,
          },
        },
      },
      orderBy: [{ openedAt: 'desc' }],
      take: 1,
    },
    submissions: {
      select: {
        status: true,
        proofs: {
          select: {
            status: true,
          },
        },
      },
    },
  });

const operationsDisputeInclude = Prisma.validator<Prisma.DisputeCaseInclude>()({
  campaignTarget: {
    include: {
      campaign: {
        select: {
          slug: true,
          title: true,
          currency: true,
        },
      },
      payout: true,
    },
  },
  openedByUser: {
    select: {
      id: true,
      email: true,
      displayName: true,
    },
  },
});

const operationsEventInclude = Prisma.validator<Prisma.FinanceEventInclude>()({
  actorUser: {
    select: {
      id: true,
      email: true,
      displayName: true,
    },
  },
  campaignTarget: {
    include: {
      campaign: {
        select: {
          slug: true,
          title: true,
        },
      },
    },
  },
});

type OperationsTarget = Prisma.CampaignTargetGetPayload<{
  include: typeof operationsTargetInclude;
}>;

type OperationsDispute = Prisma.DisputeCaseGetPayload<{
  include: typeof operationsDisputeInclude;
}>;

type OperationsEvent = Prisma.FinanceEventGetPayload<{
  include: typeof operationsEventInclude;
}>;

function buildTargetFinanceState(target: {
  quotedPrice: Prisma.Decimal | null;
  currency: string | null;
  escrowHold: {
    status: EscrowStatus;
    note: string | null;
    fundedAt: Date | null;
    heldAt: Date | null;
    releasedAt: Date | null;
    disputedAt: Date | null;
    refundedAt: Date | null;
  } | null;
  payout: {
    status: PayoutStatus;
    note: string | null;
    readyAt: Date | null;
    heldAt: Date | null;
    releasedAt: Date | null;
    disputedAt: Date | null;
    refundedAt: Date | null;
    releaseSubmissionId: string | null;
  } | null;
  submissions: Array<{
    id: string;
    status: SubmissionStatus;
    submittedAt: Date;
    proofs: Array<{
      id: string;
      status: ProofStatus;
    }>;
  }>;
}): TargetFinanceState {
  return {
    amount: target.quotedPrice?.toNumber() ?? 0,
    currency: target.currency ?? 'USD',
    escrow: {
      status: target.escrowHold?.status ?? EscrowStatus.PENDING,
      note: target.escrowHold?.note ?? null,
      fundedAt: target.escrowHold?.fundedAt ?? null,
      heldAt: target.escrowHold?.heldAt ?? null,
      releasedAt: target.escrowHold?.releasedAt ?? null,
      disputedAt: target.escrowHold?.disputedAt ?? null,
      refundedAt: target.escrowHold?.refundedAt ?? null,
    },
    payout: syncPayoutStatus(
      {
        amount: target.quotedPrice?.toNumber() ?? 0,
        currency: target.currency ?? 'USD',
        escrow: {
          status: target.escrowHold?.status ?? EscrowStatus.PENDING,
          note: target.escrowHold?.note ?? null,
          fundedAt: target.escrowHold?.fundedAt ?? null,
          heldAt: target.escrowHold?.heldAt ?? null,
          releasedAt: target.escrowHold?.releasedAt ?? null,
          disputedAt: target.escrowHold?.disputedAt ?? null,
          refundedAt: target.escrowHold?.refundedAt ?? null,
        },
        payout: {
          status: target.payout?.status ?? PayoutStatus.PENDING,
          note: target.payout?.note ?? null,
          readyAt: target.payout?.readyAt ?? null,
          heldAt: target.payout?.heldAt ?? null,
          releasedAt: target.payout?.releasedAt ?? null,
          disputedAt: target.payout?.disputedAt ?? null,
          refundedAt: target.payout?.refundedAt ?? null,
          releaseSubmissionId: target.payout?.releaseSubmissionId ?? null,
        },
        submissions: target.submissions.map((submission) => ({
          id: submission.id,
          status: submission.status,
          submittedAt: submission.submittedAt,
          proofs: submission.proofs.map((proof) => ({
            id: proof.id,
            status: proof.status,
          })),
        })),
      },
      new Date(),
    ),
    submissions: target.submissions.map((submission) => ({
      id: submission.id,
      status: submission.status,
      submittedAt: submission.submittedAt,
      proofs: submission.proofs.map((proof) => ({
        id: proof.id,
        status: proof.status,
      })),
    })),
  };
}

function upsertEscrowHold(
  client: Pick<Prisma.TransactionClient, 'escrowHold'>,
  campaignTargetId: string,
  input: {
    provider: FinanceProvider;
    amount: Prisma.Decimal;
    currency: string;
    status: EscrowStatus;
    note: string | null;
    fundedAt: Date | null;
    heldAt: Date | null;
    releasedAt: Date | null;
    disputedAt: Date | null;
    refundedAt: Date | null;
  },
) {
  return client.escrowHold.upsert({
    where: { campaignTargetId },
    update: {
      provider: input.provider,
      amount: input.amount,
      currency: input.currency,
      status: input.status,
      note: input.note,
      fundedAt: input.fundedAt,
      heldAt: input.heldAt,
      releasedAt: input.releasedAt,
      disputedAt: input.disputedAt,
      refundedAt: input.refundedAt,
    },
    create: {
      campaignTargetId,
      provider: input.provider,
      amount: input.amount,
      currency: input.currency,
      status: input.status,
      note: input.note,
      fundedAt: input.fundedAt,
      heldAt: input.heldAt,
      releasedAt: input.releasedAt,
      disputedAt: input.disputedAt,
      refundedAt: input.refundedAt,
    },
  });
}

function upsertPayout(
  client: Pick<Prisma.TransactionClient, 'payout'>,
  campaignTargetId: string,
  input: {
    provider: FinanceProvider;
    amount: Prisma.Decimal;
    currency: string;
    status: PayoutStatus;
    note: string | null;
    readyAt: Date | null;
    heldAt: Date | null;
    releasedAt: Date | null;
    disputedAt: Date | null;
    refundedAt: Date | null;
    releaseSubmissionId: string | null;
  },
) {
  return client.payout.upsert({
    where: { campaignTargetId },
    update: {
      provider: input.provider,
      amount: input.amount,
      currency: input.currency,
      status: input.status,
      note: input.note,
      readyAt: input.readyAt,
      heldAt: input.heldAt,
      releasedAt: input.releasedAt,
      disputedAt: input.disputedAt,
      refundedAt: input.refundedAt,
      releaseSubmissionId: input.releaseSubmissionId,
    },
    create: {
      campaignTargetId,
      provider: input.provider,
      amount: input.amount,
      currency: input.currency,
      status: input.status,
      note: input.note,
      readyAt: input.readyAt,
      heldAt: input.heldAt,
      releasedAt: input.releasedAt,
      disputedAt: input.disputedAt,
      refundedAt: input.refundedAt,
      releaseSubmissionId: input.releaseSubmissionId,
    },
  });
}

function normalizeNullableText(value: string | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}
