import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CampaignStatus,
  CampaignTargetStatus,
  DisputePriority,
  DisputeStatus,
  EscrowStatus,
  FinanceEventType,
  FinanceProvider,
  ListingStatus,
  PackageStatus,
  PayoutStatus,
  ProofStatus,
  Prisma,
  SubmissionStatus,
} from '@prisma/client';
import type { AccessContext } from '../auth/auth.types';
import { slugifyText } from '../common/utils/slugify';
import { PrismaService } from '../database/prisma.service';
import {
  applyFinanceAction,
  syncPayoutStatus,
  type TargetFinanceState,
} from './campaign-finance';
import { beginDisputeCase } from '../operations/dispute-flow';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { ListCampaignsDto } from './dto/list-campaigns.dto';
import { UpdateCampaignDto } from './dto/update-campaign.dto';
import { UpdateProofReviewDto } from './dto/update-proof-review.dto';
import { UpdateCampaignTargetDto } from './dto/update-campaign-target.dto';
import { UpdateSubmissionReviewDto } from './dto/update-submission-review.dto';
import {
  CampaignTargetFinanceAction,
  UpdateTargetFinanceDto,
} from './dto/update-target-finance.dto';

const campaignInclude = Prisma.validator<Prisma.CampaignInclude>()({
  organization: {
    select: {
      id: true,
      name: true,
      slug: true,
      type: true,
    },
  },
  ownerUser: {
    select: {
      id: true,
      email: true,
      displayName: true,
    },
  },
  targets: {
    orderBy: [{ createdAt: 'asc' }],
    include: {
      listing: {
        select: {
          id: true,
          title: true,
          slug: true,
          type: true,
          status: true,
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          creatorProfile: {
            select: {
              handle: true,
              user: {
                select: {
                  displayName: true,
                },
              },
            },
          },
        },
      },
      package: {
        select: {
          id: true,
          name: true,
          price: true,
          currency: true,
          turnaroundDays: true,
          status: true,
        },
      },
      submissions: {
        orderBy: [{ createdAt: 'desc' }],
        include: {
          submittedByUser: {
            select: {
              id: true,
              email: true,
              displayName: true,
            },
          },
          proofs: {
            orderBy: [{ createdAt: 'asc' }],
          },
        },
      },
      disputes: {
        where: {
          status: {
            in: [DisputeStatus.OPEN, DisputeStatus.INVESTIGATING],
          },
        },
        include: {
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
      escrowHold: true,
      payout: true,
    },
  },
});

const campaignTargetListingInclude = Prisma.validator<Prisma.ListingInclude>()({
  organization: {
    select: {
      id: true,
      name: true,
      slug: true,
      type: true,
    },
  },
  creatorProfile: {
    select: {
      handle: true,
      user: {
        select: {
          displayName: true,
        },
      },
    },
  },
  packages: {
    where: {
      status: PackageStatus.ACTIVE,
    },
    orderBy: {
      sortOrder: 'asc',
    },
  },
});

type CampaignWithRelations = Prisma.CampaignGetPayload<{
  include: typeof campaignInclude;
}>;

type ListingForCampaignTarget = Prisma.ListingGetPayload<{
  include: typeof campaignTargetListingInclude;
}>;

type FinanceTargetSnapshot = {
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
};

@Injectable()
export class CampaignsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForViewer(viewer: AccessContext, query: ListCampaignsDto) {
    const membership = this.resolveMembership(viewer, query.organizationSlug);

    const campaigns = await this.prisma.campaign.findMany({
      where: {
        organizationId: membership.organization.id,
        ...(query.status ? { status: query.status } : {}),
      },
      include: campaignInclude,
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      organization: membership.organization,
      viewerRole: membership.role,
      summary: {
        total: campaigns.length,
        draft: campaigns.filter(
          (campaign) => campaign.status === CampaignStatus.DRAFT,
        ).length,
        active: campaigns.filter(
          (campaign) => campaign.status === CampaignStatus.ACTIVE,
        ).length,
        inReview: campaigns.filter(
          (campaign) => campaign.status === CampaignStatus.IN_REVIEW,
        ).length,
        completed: campaigns.filter(
          (campaign) => campaign.status === CampaignStatus.COMPLETED,
        ).length,
        canceled: campaigns.filter(
          (campaign) => campaign.status === CampaignStatus.CANCELED,
        ).length,
      },
      items: campaigns.map((campaign) => this.mapCampaignSummary(campaign)),
    };
  }

  async findBySlugForViewer(viewer: AccessContext, slug: string) {
    const { campaign, membership } = await this.loadCampaignForViewer(
      viewer,
      slug,
    );

    await Promise.all(
      campaign.targets.map((target) => this.syncTargetPayout(target.id)),
    );

    const updatedCampaign = await this.prisma.campaign.findUniqueOrThrow({
      where: { id: campaign.id },
      include: campaignInclude,
    });

    return this.mapCampaignDetail(updatedCampaign, membership.role);
  }

  async create(viewer: AccessContext, input: CreateCampaignDto) {
    const membership = this.resolveMembership(viewer, input.organizationSlug);

    ensureChronology(input.startsAt ?? null, input.endsAt ?? null);

    return this.prisma.$transaction(async (tx) => {
      const listingsBySlug = await loadTargetListings(tx, input.targets);
      const slug = await this.buildUniqueCampaignSlug(
        tx,
        slugifyText(normalizeRequiredText(input.title, 'Campaign title')),
      );

      const campaign = await tx.campaign.create({
        data: {
          organizationId: membership.organization.id,
          ownerUserId: viewer.user.id,
          title: normalizeRequiredText(input.title, 'Campaign title'),
          slug,
          objective: normalizeRequiredText(
            input.objective,
            'Campaign objective',
          ),
          brief: normalizeNullableText(input.brief),
          successMetric: normalizeNullableText(input.successMetric),
          notes: normalizeNullableText(input.notes),
          status: input.status ?? CampaignStatus.DRAFT,
          budget: new Prisma.Decimal(input.budget),
          currency: normalizeCurrency(input.currency),
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          targets: {
            create: input.targets.map((target) =>
              mapCreateTargetInput(target, listingsBySlug),
            ),
          },
        },
        include: campaignInclude,
      });

      return this.mapCampaignDetail(campaign, membership.role);
    });
  }

  async updateCampaign(
    viewer: AccessContext,
    slug: string,
    input: UpdateCampaignDto,
  ) {
    const { campaign, membership } = await this.loadCampaignForViewer(
      viewer,
      slug,
    );
    const nextStartsAt = input.startsAt ?? campaign.startsAt ?? null;
    const nextEndsAt = input.endsAt ?? campaign.endsAt ?? null;

    ensureChronology(nextStartsAt, nextEndsAt);

    const updated = await this.prisma.campaign.update({
      where: { id: campaign.id },
      data: {
        ...(input.title !== undefined
          ? { title: normalizeRequiredText(input.title, 'Campaign title') }
          : {}),
        ...(input.objective !== undefined
          ? {
              objective: normalizeRequiredText(
                input.objective,
                'Campaign objective',
              ),
            }
          : {}),
        ...(input.brief !== undefined
          ? { brief: normalizeNullableText(input.brief) }
          : {}),
        ...(input.successMetric !== undefined
          ? { successMetric: normalizeNullableText(input.successMetric) }
          : {}),
        ...(input.notes !== undefined
          ? { notes: normalizeNullableText(input.notes) }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.budget !== undefined
          ? { budget: new Prisma.Decimal(input.budget) }
          : {}),
        ...(input.currency !== undefined
          ? { currency: normalizeCurrency(input.currency) }
          : {}),
        ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
        ...(input.endsAt !== undefined ? { endsAt: input.endsAt } : {}),
      },
      include: campaignInclude,
    });

    return this.mapCampaignDetail(updated, membership.role);
  }

  async updateTarget(
    viewer: AccessContext,
    slug: string,
    targetId: string,
    input: UpdateCampaignTargetDto,
  ) {
    const { campaign, membership } = await this.loadCampaignForViewer(
      viewer,
      slug,
    );
    const target = campaign.targets.find((item) => item.id === targetId);

    if (!target) {
      throw new NotFoundException(
        `No campaign target found for id "${targetId}" in campaign "${slug}".`,
      );
    }

    await this.prisma.campaignTarget.update({
      where: { id: target.id },
      data: {
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.notes !== undefined
          ? { notes: normalizeNullableText(input.notes) }
          : {}),
      },
    });

    return this.loadCampaignDetailAfterFinanceSync(
      campaign.id,
      membership.role,
      target.id,
    );
  }

  async updateTargetFinance(
    viewer: AccessContext,
    slug: string,
    targetId: string,
    input: UpdateTargetFinanceDto,
  ) {
    const { campaign, membership } = await this.loadCampaignForViewer(
      viewer,
      slug,
    );
    const target = campaign.targets.find((item) => item.id === targetId);

    if (!target) {
      throw new NotFoundException(
        `No campaign target found for id "${targetId}" in campaign "${slug}".`,
      );
    }

    if (
      target.disputes.length > 0 &&
      (input.action === CampaignTargetFinanceAction.RELEASE ||
        input.action === CampaignTargetFinanceAction.REFUND)
    ) {
      throw new BadRequestException(
        'Resolve the active dispute from the ops queue before releasing or refunding this target.',
      );
    }

    const actedAt = input.actedAt ?? new Date();
    const note = normalizeNullableText(input.note);

    let nextFinanceState: ReturnType<typeof applyFinanceAction>;

    try {
      nextFinanceState = applyFinanceAction(
        this.buildTargetFinanceState(target),
        {
          action: input.action,
          note,
          at: actedAt,
        },
      );
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Finance action failed.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await upsertEscrowHold(tx, target.id, {
        provider: target.escrowHold?.provider ?? FinanceProvider.LOCAL_MOCK,
        amount: target.quotedPrice ?? new Prisma.Decimal(0),
        currency: target.currency ?? campaign.currency,
        ...nextFinanceState.escrow,
      });

      await upsertPayout(tx, target.id, {
        provider: target.payout?.provider ?? FinanceProvider.LOCAL_MOCK,
        amount: target.quotedPrice ?? new Prisma.Decimal(0),
        currency: target.currency ?? campaign.currency,
        ...nextFinanceState.payout,
      });

      const disputeCaseId =
        input.action === CampaignTargetFinanceAction.DISPUTE
          ? await upsertDisputeCase(tx, {
              target,
              campaignTitle: campaign.title,
              viewer,
              note,
            })
          : null;

      await tx.financeEvent.create({
        data: {
          campaignTargetId: target.id,
          actorUserId: viewer.user.id,
          disputeCaseId,
          provider:
            target.payout?.provider ??
            target.escrowHold?.provider ??
            FinanceProvider.LOCAL_MOCK,
          type: mapFinanceEventType(input.action),
          amount: target.quotedPrice ?? new Prisma.Decimal(0),
          currency: target.currency ?? campaign.currency,
          note,
          metadata: {
            action: input.action,
            payoutStatus: nextFinanceState.payout.status,
            escrowStatus: nextFinanceState.escrow.status,
          },
          occurredAt: actedAt,
        },
      });
    });

    return this.loadCampaignDetailAfterFinanceSync(
      campaign.id,
      membership.role,
      target.id,
    );
  }

  async createSubmission(
    viewer: AccessContext,
    slug: string,
    input: CreateSubmissionDto,
  ) {
    const { campaign, membership } = await this.loadCampaignForViewer(
      viewer,
      slug,
    );
    const target = campaign.targets.find((item) => item.id === input.targetId);

    if (!target) {
      throw new NotFoundException(
        `No campaign target found for id "${input.targetId}" in campaign "${slug}".`,
      );
    }

    if (campaign.status === CampaignStatus.CANCELED) {
      throw new BadRequestException(
        'Cannot create submissions on a canceled campaign.',
      );
    }

    if (target.status === CampaignTargetStatus.DECLINED) {
      throw new BadRequestException(
        'Cannot create submissions for a declined target.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.submission.create({
        data: {
          campaignTargetId: target.id,
          submittedByUserId: viewer.user.id,
          headline: normalizeRequiredText(
            input.headline,
            'Submission headline',
          ),
          summary: normalizeNullableText(input.summary),
          internalNote: normalizeNullableText(input.internalNote),
          status: input.status ?? SubmissionStatus.SUBMITTED,
          proofs: {
            create: input.proofs.map((proof) => ({
              label: normalizeRequiredText(proof.label, 'Proof label'),
              url: proof.url.trim(),
              note: normalizeNullableText(proof.note),
            })),
          },
        },
      });

      if (
        target.status === CampaignTargetStatus.TARGETED ||
        target.status === CampaignTargetStatus.CONTACTED
      ) {
        await tx.campaignTarget.update({
          where: { id: target.id },
          data: {
            status: CampaignTargetStatus.IN_PROGRESS,
          },
        });
      }
    });

    return this.loadCampaignDetailAfterFinanceSync(
      campaign.id,
      membership.role,
      target.id,
    );
  }

  async reviewSubmission(
    viewer: AccessContext,
    slug: string,
    submissionId: string,
    input: UpdateSubmissionReviewDto,
  ) {
    ensureAtLeastOneField(
      [input.status, input.reviewNote],
      'Provide a status or review note for the submission review.',
    );

    const { campaign, membership } = await this.loadCampaignForViewer(
      viewer,
      slug,
    );
    const resolved = findSubmissionInCampaign(campaign, submissionId);

    if (!resolved) {
      throw new NotFoundException(
        `No submission found for id "${submissionId}" in campaign "${slug}".`,
      );
    }

    const { target, submission } = resolved;
    const nextSubmissionStatus = input.status ?? submission.status;
    const nextSubmissionStatuses = target.submissions.map((item) =>
      item.id === submission.id ? nextSubmissionStatus : item.status,
    );
    const nextTargetStatus = deriveTargetStatusFromSubmissions(
      nextSubmissionStatuses,
    );
    const reviewTimestamp = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.submission.update({
        where: { id: submission.id },
        data: {
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.reviewNote !== undefined
            ? { reviewNote: normalizeNullableText(input.reviewNote) }
            : {}),
          reviewedAt: reviewTimestamp,
        },
      });

      if (target.status !== nextTargetStatus) {
        await tx.campaignTarget.update({
          where: { id: target.id },
          data: {
            status: nextTargetStatus,
          },
        });
      }
    });

    return this.loadCampaignDetailAfterFinanceSync(
      campaign.id,
      membership.role,
      target.id,
    );
  }

  async reviewProof(
    viewer: AccessContext,
    slug: string,
    submissionId: string,
    proofId: string,
    input: UpdateProofReviewDto,
  ) {
    ensureAtLeastOneField(
      [input.status, input.reviewNote],
      'Provide a status or review note for the proof review.',
    );

    const { campaign, membership } = await this.loadCampaignForViewer(
      viewer,
      slug,
    );
    const resolved = findSubmissionInCampaign(campaign, submissionId);

    if (!resolved) {
      throw new NotFoundException(
        `No submission found for id "${submissionId}" in campaign "${slug}".`,
      );
    }

    const { target, submission } = resolved;
    const proof = submission.proofs.find((item) => item.id === proofId);

    if (!proof) {
      throw new NotFoundException(
        `No proof found for id "${proofId}" in submission "${submissionId}".`,
      );
    }

    const nextProofStatus = input.status ?? proof.status;
    const shouldRequestRevision =
      nextProofStatus === ProofStatus.REJECTED &&
      submission.status === SubmissionStatus.APPROVED;
    const nextSubmissionStatus = shouldRequestRevision
      ? SubmissionStatus.REVISION_REQUESTED
      : submission.status;
    const nextSubmissionStatuses = target.submissions.map((item) =>
      item.id === submission.id ? nextSubmissionStatus : item.status,
    );
    const nextTargetStatus = deriveTargetStatusFromSubmissions(
      nextSubmissionStatuses,
    );
    const reviewTimestamp = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.proof.update({
        where: { id: proof.id },
        data: {
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.reviewNote !== undefined
            ? { reviewNote: normalizeNullableText(input.reviewNote) }
            : {}),
          reviewedAt: reviewTimestamp,
        },
      });

      if (shouldRequestRevision) {
        await tx.submission.update({
          where: { id: submission.id },
          data: {
            status: SubmissionStatus.REVISION_REQUESTED,
            reviewedAt: reviewTimestamp,
            reviewNote:
              submission.reviewNote ??
              'A proof was rejected during review, so revisions are required.',
          },
        });
      }

      if (target.status !== nextTargetStatus) {
        await tx.campaignTarget.update({
          where: { id: target.id },
          data: {
            status: nextTargetStatus,
          },
        });
      }
    });

    return this.loadCampaignDetailAfterFinanceSync(
      campaign.id,
      membership.role,
      target.id,
    );
  }

  private mapCampaignSummary(campaign: CampaignWithRelations) {
    return {
      id: campaign.id,
      slug: campaign.slug,
      title: campaign.title,
      objective: campaign.objective,
      status: campaign.status,
      budget: campaign.budget.toNumber(),
      currency: campaign.currency,
      startsAt: campaign.startsAt,
      endsAt: campaign.endsAt,
      createdAt: campaign.createdAt,
      updatedAt: campaign.updatedAt,
      targetCount: campaign.targets.length,
      approvedTargets: campaign.targets.filter(
        (target) => target.status === CampaignTargetStatus.APPROVED,
      ).length,
      organization: campaign.organization,
      owner: campaign.ownerUser,
    };
  }

  private mapCampaignDetail(
    campaign: CampaignWithRelations,
    viewerRole: string,
  ) {
    return {
      ...this.mapCampaignSummary(campaign),
      viewerRole,
      brief: campaign.brief,
      successMetric: campaign.successMetric,
      notes: campaign.notes,
      targets: campaign.targets.map((target) => ({
        id: target.id,
        status: target.status,
        notes: target.notes,
        quotedPrice: target.quotedPrice?.toNumber() ?? null,
        currency: target.currency,
        listingTitleSnapshot: target.listingTitleSnapshot,
        packageNameSnapshot: target.packageNameSnapshot,
        listing: {
          id: target.listing.id,
          slug: target.listing.slug,
          title: target.listing.title,
          type: target.listing.type,
          status: target.listing.status,
          organization: target.listing.organization,
          creator: target.listing.creatorProfile
            ? {
                handle: target.listing.creatorProfile.handle,
                displayName: target.listing.creatorProfile.user.displayName,
              }
            : null,
        },
        package: target.package
          ? {
              id: target.package.id,
              name: target.package.name,
              price: target.package.price.toNumber(),
              currency: target.package.currency,
              turnaroundDays: target.package.turnaroundDays,
              status: target.package.status,
            }
          : null,
        escrow: {
          status: target.escrowHold?.status ?? EscrowStatus.PENDING,
          provider: target.escrowHold?.provider ?? FinanceProvider.LOCAL_MOCK,
          amount:
            target.escrowHold?.amount.toNumber() ??
            target.quotedPrice?.toNumber() ??
            0,
          currency:
            target.escrowHold?.currency ?? target.currency ?? campaign.currency,
          note: target.escrowHold?.note ?? null,
          fundedAt: target.escrowHold?.fundedAt ?? null,
          heldAt: target.escrowHold?.heldAt ?? null,
          releasedAt: target.escrowHold?.releasedAt ?? null,
          disputedAt: target.escrowHold?.disputedAt ?? null,
          refundedAt: target.escrowHold?.refundedAt ?? null,
        },
        payout: {
          status: target.payout?.status ?? PayoutStatus.PENDING,
          provider: target.payout?.provider ?? FinanceProvider.LOCAL_MOCK,
          amount:
            target.payout?.amount.toNumber() ??
            target.quotedPrice?.toNumber() ??
            0,
          currency:
            target.payout?.currency ?? target.currency ?? campaign.currency,
          note: target.payout?.note ?? null,
          readyAt: target.payout?.readyAt ?? null,
          heldAt: target.payout?.heldAt ?? null,
          releasedAt: target.payout?.releasedAt ?? null,
          disputedAt: target.payout?.disputedAt ?? null,
          refundedAt: target.payout?.refundedAt ?? null,
          releaseSubmissionId: target.payout?.releaseSubmissionId ?? null,
        },
        activeDispute: target.disputes[0]
          ? {
              id: target.disputes[0].id,
              status: target.disputes[0].status,
              priority: target.disputes[0].priority,
              title: target.disputes[0].title,
              description: target.disputes[0].description,
              openedAt: target.disputes[0].openedAt,
              openedBy: target.disputes[0].openedByUser,
            }
          : null,
        submissions: target.submissions.map((submission) => ({
          id: submission.id,
          headline: submission.headline,
          summary: submission.summary,
          internalNote: submission.internalNote,
          status: submission.status,
          submittedAt: submission.submittedAt,
          reviewedAt: submission.reviewedAt,
          reviewNote: submission.reviewNote,
          submittedBy: submission.submittedByUser,
          proofs: submission.proofs.map((proof) => ({
            id: proof.id,
            label: proof.label,
            url: proof.url,
            note: proof.note,
            status: proof.status,
            reviewNote: proof.reviewNote,
            reviewedAt: proof.reviewedAt,
            createdAt: proof.createdAt,
          })),
        })),
      })),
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
        'No active organization available for campaign access.',
      );
    }

    return membership;
  }

  private async loadCampaignForViewer(viewer: AccessContext, slug: string) {
    const campaign = await this.prisma.campaign.findUnique({
      where: { slug },
      include: campaignInclude,
    });

    if (!campaign) {
      throw new NotFoundException(`No campaign found for slug "${slug}".`);
    }

    const membership = viewer.organizations.find(
      (item) => item.organization.id === campaign.organizationId,
    );

    if (!membership) {
      throw new ForbiddenException(
        `You do not have access to campaign "${slug}".`,
      );
    }

    return { campaign, membership };
  }

  private async loadCampaignDetailAfterFinanceSync(
    campaignId: string,
    viewerRole: string,
    targetId: string,
  ) {
    await this.syncTargetPayout(targetId);

    const updatedCampaign = await this.prisma.campaign.findUniqueOrThrow({
      where: { id: campaignId },
      include: campaignInclude,
    });

    return this.mapCampaignDetail(updatedCampaign, viewerRole);
  }

  private async syncTargetPayout(targetId: string) {
    const target = await this.prisma.campaignTarget.findUnique({
      where: { id: targetId },
      include: {
        submissions: {
          orderBy: [{ createdAt: 'desc' }],
          include: {
            proofs: {
              orderBy: [{ createdAt: 'asc' }],
            },
          },
        },
        escrowHold: true,
        payout: true,
      },
    });

    if (!target) {
      return;
    }

    const nextPayout = syncPayoutStatus(
      this.buildTargetFinanceState(target),
      new Date(),
    );

    await upsertPayout(this.prisma, target.id, {
      provider: target.payout?.provider ?? FinanceProvider.LOCAL_MOCK,
      amount: target.quotedPrice ?? new Prisma.Decimal(0),
      currency: target.currency ?? 'USD',
      ...nextPayout,
    });
  }

  private buildTargetFinanceState(
    target: FinanceTargetSnapshot,
  ): TargetFinanceState {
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
    };
  }

  private async buildUniqueCampaignSlug(
    tx: Prisma.TransactionClient,
    baseSlug: string,
  ) {
    for (let suffix = 0; suffix < 50; suffix += 1) {
      const candidate = suffix === 0 ? baseSlug : `${baseSlug}-${suffix + 1}`;
      const existing = await tx.campaign.findUnique({
        where: { slug: candidate },
      });

      if (!existing) {
        return candidate;
      }
    }

    throw new BadRequestException(
      'Unable to allocate a unique campaign slug. Please adjust the title and retry.',
    );
  }
}

async function loadTargetListings(
  tx: Prisma.TransactionClient,
  targets: CreateCampaignDto['targets'],
) {
  const requestedListingSlugs = [
    ...new Set(targets.map((target) => target.listingSlug.trim())),
  ];

  const listings = await tx.listing.findMany({
    where: {
      slug: {
        in: requestedListingSlugs,
      },
      status: ListingStatus.PUBLISHED,
    },
    include: campaignTargetListingInclude,
  });

  if (listings.length !== requestedListingSlugs.length) {
    const foundListingSlugs = new Set(listings.map((listing) => listing.slug));
    const missingSlugs = requestedListingSlugs.filter(
      (slug) => !foundListingSlugs.has(slug),
    );

    throw new NotFoundException(
      `No published listing found for slug(s): ${missingSlugs.join(', ')}.`,
    );
  }

  return new Map(listings.map((listing) => [listing.slug, listing] as const));
}

function mapCreateTargetInput(
  target: CreateCampaignDto['targets'][number],
  listingsBySlug: Map<string, ListingForCampaignTarget>,
) {
  const normalizedSlug = target.listingSlug.trim();
  const listing = listingsBySlug.get(normalizedSlug);

  if (!listing) {
    throw new NotFoundException(
      `No published listing found for slug "${normalizedSlug}".`,
    );
  }

  const normalizedPackageId = target.packageId?.trim();
  const selectedPackage = normalizedPackageId
    ? listing.packages.find((pkg) => pkg.id === normalizedPackageId)
    : null;

  if (normalizedPackageId && !selectedPackage) {
    throw new NotFoundException(
      `No active package found for listing "${normalizedSlug}" with id "${normalizedPackageId}".`,
    );
  }

  const quotedPrice = selectedPackage?.price ?? listing.basePrice;
  const currency = selectedPackage?.currency ?? listing.currency;

  return {
    listingId: listing.id,
    packageId: selectedPackage?.id,
    listingTitleSnapshot: listing.title,
    packageNameSnapshot: selectedPackage?.name,
    notes: normalizeNullableText(target.notes),
    quotedPrice,
    currency,
  };
}

type FinanceWriteClient = Pick<
  Prisma.TransactionClient,
  'escrowHold' | 'payout' | 'disputeCase' | 'financeEvent'
>;

type EscrowUpsertInput = {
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
};

type PayoutUpsertInput = {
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
};

function upsertEscrowHold(
  client: FinanceWriteClient,
  campaignTargetId: string,
  input: EscrowUpsertInput,
) {
  const payload = {
    provider: input.provider,
    status: input.status,
    amount: input.amount,
    currency: normalizeCurrency(input.currency),
    note: input.note,
    fundedAt: input.fundedAt,
    heldAt: input.heldAt,
    releasedAt: input.releasedAt,
    disputedAt: input.disputedAt,
    refundedAt: input.refundedAt,
  };

  return client.escrowHold.upsert({
    where: {
      campaignTargetId,
    },
    update: payload,
    create: {
      campaignTargetId,
      ...payload,
    },
  });
}

function upsertPayout(
  client: FinanceWriteClient,
  campaignTargetId: string,
  input: PayoutUpsertInput,
) {
  const payload = {
    provider: input.provider,
    status: input.status,
    amount: input.amount,
    currency: normalizeCurrency(input.currency),
    note: input.note,
    readyAt: input.readyAt,
    heldAt: input.heldAt,
    releasedAt: input.releasedAt,
    disputedAt: input.disputedAt,
    refundedAt: input.refundedAt,
    releaseSubmissionId: input.releaseSubmissionId,
  };

  return client.payout.upsert({
    where: {
      campaignTargetId,
    },
    update: payload,
    create: {
      campaignTargetId,
      ...payload,
    },
  });
}

async function upsertDisputeCase(
  client: Pick<Prisma.TransactionClient, 'disputeCase'>,
  input: {
    target: CampaignWithRelations['targets'][number];
    campaignTitle: string;
    viewer: AccessContext;
    note: string | null;
  },
) {
  const existingDispute = input.target.disputes[0] ?? null;

  if (existingDispute) {
    const updated = await client.disputeCase.update({
      where: { id: existingDispute.id },
      data: {
        status: DisputeStatus.OPEN,
        priority:
          input.target.quotedPrice &&
          input.target.quotedPrice.gte(new Prisma.Decimal(5000))
            ? DisputePriority.HIGH
            : existingDispute.priority,
        description: input.note ?? existingDispute.description,
      },
    });

    return updated.id;
  }

  const draft = beginDisputeCase(
    {
      amount: input.target.quotedPrice?.toNumber() ?? 0,
      payoutStatus: input.target.payout?.status ?? PayoutStatus.PENDING,
      listingTitle: input.target.listingTitleSnapshot,
      campaignTitle: input.campaignTitle,
    },
    {
      note: input.note,
    },
  );

  const created = await client.disputeCase.create({
    data: {
      campaignTargetId: input.target.id,
      openedByUserId: input.viewer.user.id,
      status: draft.status,
      priority: draft.priority,
      title: draft.title,
      description: draft.description,
    },
  });

  return created.id;
}

function mapFinanceEventType(action: CampaignTargetFinanceAction) {
  switch (action) {
    case CampaignTargetFinanceAction.FUND:
      return FinanceEventType.ESCROW_FUNDED;
    case CampaignTargetFinanceAction.HOLD:
      return FinanceEventType.HOLD_APPLIED;
    case CampaignTargetFinanceAction.DISPUTE:
      return FinanceEventType.DISPUTE_OPENED;
    case CampaignTargetFinanceAction.RELEASE:
      return FinanceEventType.PAYOUT_RELEASED;
    case CampaignTargetFinanceAction.REFUND:
      return FinanceEventType.ESCROW_REFUNDED;
    default:
      return FinanceEventType.DISPUTE_UPDATED;
  }
}

function normalizeCurrency(currency: string | undefined) {
  return (currency?.trim().toUpperCase() || 'USD').slice(0, 3);
}

function normalizeRequiredText(value: string, label: string) {
  const normalized = value.trim();

  if (!normalized) {
    throw new BadRequestException(`${label} cannot be empty.`);
  }

  return normalized;
}

function normalizeNullableText(value: string | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

function ensureAtLeastOneField(values: unknown[], message: string) {
  if (values.every((value) => value === undefined)) {
    throw new BadRequestException(message);
  }
}

function findSubmissionInCampaign(
  campaign: CampaignWithRelations,
  submissionId: string,
) {
  for (const target of campaign.targets) {
    const submission = target.submissions.find(
      (item) => item.id === submissionId,
    );

    if (submission) {
      return { target, submission };
    }
  }

  return null;
}

function deriveTargetStatusFromSubmissions(statuses: SubmissionStatus[]) {
  if (statuses.some((status) => status === SubmissionStatus.APPROVED)) {
    return CampaignTargetStatus.APPROVED;
  }

  return CampaignTargetStatus.IN_PROGRESS;
}

function ensureChronology(startsAt: Date | null, endsAt: Date | null) {
  if (startsAt && endsAt && startsAt > endsAt) {
    throw new BadRequestException(
      'Campaign start date must be before the end date.',
    );
  }
}
