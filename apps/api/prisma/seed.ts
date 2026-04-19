import {
  CampaignStatus,
  CampaignTargetStatus,
  DisputePriority,
  DisputeStatus,
  EscrowStatus,
  FinanceEventType,
  FinanceProvider,
  ListingStatus,
  ListingType,
  MembershipRole,
  MembershipStatus,
  OrganizationType,
  PackageStatus,
  PayoutStatus,
  PrismaClient,
  ProofStatus,
  SubmissionStatus,
  VerificationStatus,
} from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await cleanupSeedData();

  const founder = await prisma.user.create({
    data: {
      email: 'founder@veltrix.io',
      displayName: 'Veltrix Founder',
      creatorProfile: {
        create: {
          handle: 'veltrix',
          bio: 'Founder-operator account used to run local Veltrix Ads demos.',
          niches: ['marketplace ops', 'launch strategy', 'crypto growth'],
          verificationStatus: VerificationStatus.VERIFIED,
          responseTimeHours: 4,
          averageEngagement: 5.7,
        },
      },
    },
  });

  const ria = await prisma.user.create({
    data: {
      email: 'ria@veltrix.io',
      displayName: 'Ria Sol',
      creatorProfile: {
        create: {
          handle: 'raidbyria',
          bio: 'Web3 copy-led creator focused on launch threads and founder positioning.',
          niches: ['launch strategy', 'token storytelling', 'community growth'],
          verificationStatus: VerificationStatus.VERIFIED,
          responseTimeHours: 8,
          averageEngagement: 6.4,
        },
      },
    },
    include: {
      creatorProfile: true,
    },
  });

  const alpha = await prisma.user.create({
    data: {
      email: 'alpha@veltrix.io',
      displayName: 'Alpha Motion',
      creatorProfile: {
        create: {
          handle: 'alphamotion',
          bio: 'Video-led creator turning protocol updates into creator-native explainers.',
          niches: ['video', 'education', 'protocol launches'],
          verificationStatus: VerificationStatus.VERIFIED,
          responseTimeHours: 24,
          averageEngagement: 8.1,
        },
      },
    },
    include: {
      creatorProfile: true,
    },
  });

  const syndicateOperator = await prisma.user.create({
    data: {
      email: 'ops@signalsyndicate.io',
      displayName: 'Signal Syndicate Ops',
    },
  });

  const veltrixLabs = await prisma.organization.create({
    data: {
      name: 'Veltrix Labs',
      slug: 'veltrix-labs',
      type: OrganizationType.AGENCY,
      billingEmail: 'founder@veltrix.io',
      description: 'Operator-led workspace for Veltrix Ads local development.',
    },
  });

  const alphaMotion = await prisma.organization.create({
    data: {
      name: 'Alpha Motion',
      slug: 'alpha-motion',
      type: OrganizationType.CREATOR,
      billingEmail: 'alpha@veltrix.io',
      description: 'Video explainers for launches and protocol updates.',
    },
  });

  const signalSyndicate = await prisma.organization.create({
    data: {
      name: 'Signal Syndicate',
      slug: 'signal-syndicate',
      type: OrganizationType.MEDIA,
      billingEmail: 'ops@signalsyndicate.io',
      description: 'Raid-room activation and launch-hour visibility support.',
    },
  });

  await prisma.organizationMembership.createMany({
    data: [
      {
        userId: founder.id,
        organizationId: veltrixLabs.id,
        role: MembershipRole.OWNER,
        status: MembershipStatus.ACTIVE,
        isDefault: true,
      },
      {
        userId: ria.id,
        organizationId: veltrixLabs.id,
        role: MembershipRole.MEMBER,
        status: MembershipStatus.ACTIVE,
        isDefault: true,
      },
      {
        userId: alpha.id,
        organizationId: alphaMotion.id,
        role: MembershipRole.OWNER,
        status: MembershipStatus.ACTIVE,
        isDefault: true,
      },
      {
        userId: syndicateOperator.id,
        organizationId: signalSyndicate.id,
        role: MembershipRole.OWNER,
        status: MembershipStatus.ACTIVE,
        isDefault: true,
      },
    ],
  });

  const founderStoryListing = await prisma.listing.create({
    data: {
      organizationId: veltrixLabs.id,
      creatorProfileId: ria.creatorProfile?.id,
      title: 'Founder Story Thread Pack',
      slug: 'founder-story-thread-pack',
      summary:
        'Narrative launch package for founder-led campaigns that need a strong launch-week voice.',
      type: ListingType.SOCIAL_POST,
      status: ListingStatus.PUBLISHED,
      basePrice: 950,
      currency: 'USD',
    },
  });

  const launchThread = await prisma.package.create({
    data: {
      listingId: founderStoryListing.id,
      name: 'Launch Thread',
      description: 'One launch thread with CTA structure and a revision pass.',
      deliverables: ['1 thread', '1 revision', 'launch CTA'],
      turnaroundDays: 2,
      price: 950,
      currency: 'USD',
      status: PackageStatus.ACTIVE,
      sortOrder: 1,
    },
  });

  const launchThreadAmplified = await prisma.package.create({
    data: {
      listingId: founderStoryListing.id,
      name: 'Launch Thread + Quote Support',
      description: 'Thread plus quote-post amplification for 48 hours.',
      deliverables: ['1 thread', '3 quote posts', 'launch CTA'],
      turnaroundDays: 3,
      price: 1450,
      currency: 'USD',
      status: PackageStatus.ACTIVE,
      sortOrder: 2,
    },
  });

  const videoExplainerListing = await prisma.listing.create({
    data: {
      organizationId: alphaMotion.id,
      creatorProfileId: alpha.creatorProfile?.id,
      title: 'Crypto Video Explainer Drop',
      slug: 'crypto-video-explainer-drop',
      summary:
        'Short-form creator package for simplifying major protocol updates or product launches.',
      type: ListingType.VIDEO,
      status: ListingStatus.PUBLISHED,
      basePrice: 2200,
      currency: 'USD',
    },
  });

  const oneExplainer = await prisma.package.create({
    data: {
      listingId: videoExplainerListing.id,
      name: 'One Explainer',
      description: 'One edited short-form explainer optimized for launch recuts.',
      deliverables: ['1 short-form video', 'caption copy', 'thumbnail frame'],
      turnaroundDays: 4,
      price: 2200,
      currency: 'USD',
      status: PackageStatus.ACTIVE,
      sortOrder: 1,
    },
  });

  const explainerSeries = await prisma.package.create({
    data: {
      listingId: videoExplainerListing.id,
      name: 'Explainer Series',
      description: 'Three-part explainer sequence for launch week with rollout plan.',
      deliverables: ['3 videos', 'rollout plan', 'caption pack'],
      turnaroundDays: 6,
      price: 5200,
      currency: 'USD',
      status: PackageStatus.ACTIVE,
      sortOrder: 2,
    },
  });

  const raidRoomListing = await prisma.listing.create({
    data: {
      organizationId: signalSyndicate.id,
      title: 'Raid Room Activation',
      slug: 'raid-room-activation',
      summary:
        'Coordinated raid package for turning launch moments into visible social proof.',
      type: ListingType.RAID,
      status: ListingStatus.PUBLISHED,
      basePrice: 680,
      currency: 'USD',
    },
  });

  const raidSprint = await prisma.package.create({
    data: {
      listingId: raidRoomListing.id,
      name: 'Raid Sprint',
      description: '90-minute operator-run raid room with tracked posting window.',
      deliverables: ['raid room', 'operator moderation', 'post window report'],
      turnaroundDays: 1,
      price: 680,
      currency: 'USD',
      status: PackageStatus.ACTIVE,
      sortOrder: 1,
    },
  });

  const conversionBundle = await prisma.listing.create({
    data: {
      organizationId: veltrixLabs.id,
      title: 'Community Conversion Bundle',
      slug: 'community-conversion-bundle',
      summary:
        'Education-first offer for warming colder traffic into qualified product signups.',
      type: ListingType.NEWSLETTER,
      status: ListingStatus.DRAFT,
      basePrice: 1800,
      currency: 'USD',
    },
  });

  const genesisWeek = await prisma.campaign.create({
    data: {
      organizationId: veltrixLabs.id,
      ownerUserId: founder.id,
      title: 'Veltrix Genesis Week',
      slug: 'veltrix-genesis-week',
      objective:
        'Launch Veltrix Ads with visible social proof and founder-led storytelling.',
      brief:
        'Drive narrative saturation across X and Telegram during launch week with clear conversion hooks into the Veltrix ecosystem.',
      successMetric: 'Qualified founder conversations and marketplace pilot bookings.',
      notes:
        'Prioritize creators who can translate product complexity into high-trust operator language.',
      status: CampaignStatus.ACTIVE,
      budget: 6200,
      currency: 'USD',
      startsAt: new Date('2026-04-22T00:00:00.000Z'),
      endsAt: new Date('2026-04-29T00:00:00.000Z'),
    },
  });

  const approvedTarget = await prisma.campaignTarget.create({
    data: {
      campaignId: genesisWeek.id,
      listingId: founderStoryListing.id,
      packageId: launchThreadAmplified.id,
      listingTitleSnapshot: founderStoryListing.title,
      packageNameSnapshot: launchThreadAmplified.name,
      notes: 'Use as hero storytelling asset on day one.',
      status: CampaignTargetStatus.APPROVED,
      quotedPrice: 1450,
      currency: 'USD',
    },
  });

  const approvedSubmission = await prisma.submission.create({
    data: {
      campaignTargetId: approvedTarget.id,
      submittedByUserId: founder.id,
      headline: 'Founder launch thread approved for day one',
      summary:
        'Thread draft and quote-support cadence are aligned to the launch window with conversion CTA toward pilot bookings.',
      internalNote: 'Keep this pinned in the day-one runbook.',
      status: SubmissionStatus.APPROVED,
      submittedAt: new Date('2026-04-19T07:30:00.000Z'),
      reviewedAt: new Date('2026-04-19T09:10:00.000Z'),
      reviewNote: 'Approved without revisions. Schedule into the launch calendar.',
    },
  });

  await prisma.proof.createMany({
    data: [
      {
        submissionId: approvedSubmission.id,
        label: 'Thread draft',
        url: 'https://example.com/veltrix/thread-draft',
        note: 'Draft copy deck with CTA framing.',
        status: ProofStatus.VERIFIED,
        reviewNote: 'Copy and CTA approved for release.',
        reviewedAt: new Date('2026-04-19T08:50:00.000Z'),
        createdAt: new Date('2026-04-19T07:31:00.000Z'),
      },
      {
        submissionId: approvedSubmission.id,
        label: 'Quote support plan',
        url: 'https://example.com/veltrix/quote-support',
        note: 'Two-day quote-post schedule.',
        status: ProofStatus.VERIFIED,
        reviewNote: 'Support cadence cleared for day-one amplification.',
        reviewedAt: new Date('2026-04-19T08:58:00.000Z'),
        createdAt: new Date('2026-04-19T07:35:00.000Z'),
      },
    ],
  });

  await prisma.escrowHold.create({
    data: {
      campaignTargetId: approvedTarget.id,
      provider: FinanceProvider.LOCAL_MOCK,
      status: EscrowStatus.FUNDED,
      amount: 1450,
      currency: 'USD',
      note: 'Launch budget is funded and cleared for operator release.',
      fundedAt: new Date('2026-04-19T06:40:00.000Z'),
    },
  });

  await prisma.payout.create({
    data: {
      campaignTargetId: approvedTarget.id,
      provider: FinanceProvider.LOCAL_MOCK,
      status: PayoutStatus.READY,
      amount: 1450,
      currency: 'USD',
      note: 'All proofs verified and payout can be released on command.',
      readyAt: new Date('2026-04-19T09:10:00.000Z'),
    },
  });

  const inReviewTarget = await prisma.campaignTarget.create({
    data: {
      campaignId: genesisWeek.id,
      listingId: videoExplainerListing.id,
      packageId: oneExplainer.id,
      listingTitleSnapshot: videoExplainerListing.title,
      packageNameSnapshot: oneExplainer.name,
      notes: 'Hold for protocol explainer on day three.',
      status: CampaignTargetStatus.IN_PROGRESS,
      quotedPrice: 2200,
      currency: 'USD',
    },
  });

  const inReviewSubmission = await prisma.submission.create({
    data: {
      campaignTargetId: inReviewTarget.id,
      submittedByUserId: founder.id,
      headline: 'Video explainer storyboard in review',
      summary:
        'Initial storyboard is ready, waiting on final protocol screenshots and CTA screen.',
      internalNote: 'Need screenshots from product team before creator lock.',
      status: SubmissionStatus.SUBMITTED,
      submittedAt: new Date('2026-04-19T10:20:00.000Z'),
    },
  });

  await prisma.proof.create({
    data: {
      submissionId: inReviewSubmission.id,
      label: 'Storyboard board',
      url: 'https://example.com/veltrix/storyboard',
      note: 'Frame-by-frame outline for the explainer.',
      status: ProofStatus.PENDING,
      createdAt: new Date('2026-04-19T10:22:00.000Z'),
    },
  });

  await prisma.escrowHold.create({
    data: {
      campaignTargetId: inReviewTarget.id,
      provider: FinanceProvider.LOCAL_MOCK,
      status: EscrowStatus.FUNDED,
      amount: 2200,
      currency: 'USD',
      note: 'Escrow is funded, but release is blocked until proof review clears.',
      fundedAt: new Date('2026-04-19T08:20:00.000Z'),
    },
  });

  await prisma.payout.create({
    data: {
      campaignTargetId: inReviewTarget.id,
      provider: FinanceProvider.LOCAL_MOCK,
      status: PayoutStatus.PENDING,
      amount: 2200,
      currency: 'USD',
      note: 'Submission exists, but payout is still waiting on proof verification.',
    },
  });

  const disputedTarget = await prisma.campaignTarget.create({
    data: {
      campaignId: genesisWeek.id,
      listingId: raidRoomListing.id,
      packageId: raidSprint.id,
      listingTitleSnapshot: raidRoomListing.title,
      packageNameSnapshot: raidSprint.name,
      notes: 'Launch-hour backup amplification with dispute rehearsal.',
      status: CampaignTargetStatus.IN_PROGRESS,
      quotedPrice: 680,
      currency: 'USD',
    },
  });

  const disputedSubmission = await prisma.submission.create({
    data: {
      campaignTargetId: disputedTarget.id,
      submittedByUserId: founder.id,
      headline: 'Raid room evidence needs revision',
      summary:
        'Operator received incomplete reach screenshots and is holding the release until evidence is complete.',
      internalNote: 'Use this target to exercise dispute resolution from the ops console.',
      status: SubmissionStatus.REVISION_REQUESTED,
      submittedAt: new Date('2026-04-19T10:55:00.000Z'),
      reviewedAt: new Date('2026-04-19T11:08:00.000Z'),
      reviewNote: 'Reach evidence was incomplete. Resubmission required.',
    },
  });

  await prisma.proof.create({
    data: {
      submissionId: disputedSubmission.id,
      label: 'Raid screenshot batch',
      url: 'https://example.com/veltrix/raid-screenshots',
      note: 'Initial screenshot pack from the raid window.',
      status: ProofStatus.REJECTED,
      reviewNote: 'Missing timestamp evidence for the agreed launch slot.',
      reviewedAt: new Date('2026-04-19T11:08:00.000Z'),
      createdAt: new Date('2026-04-19T10:56:00.000Z'),
    },
  });

  await prisma.escrowHold.create({
    data: {
      campaignTargetId: disputedTarget.id,
      provider: FinanceProvider.LOCAL_MOCK,
      status: EscrowStatus.DISPUTED,
      amount: 680,
      currency: 'USD',
      note: 'Disputed after the raid window evidence came in incomplete.',
      fundedAt: new Date('2026-04-19T10:40:00.000Z'),
      disputedAt: new Date('2026-04-19T11:10:00.000Z'),
    },
  });

  await prisma.payout.create({
    data: {
      campaignTargetId: disputedTarget.id,
      provider: FinanceProvider.LOCAL_MOCK,
      status: PayoutStatus.DISPUTED,
      amount: 680,
      currency: 'USD',
      note: 'Release paused while operator dispute is active.',
      disputedAt: new Date('2026-04-19T11:10:00.000Z'),
    },
  });

  const dispute = await prisma.disputeCase.create({
    data: {
      campaignTargetId: disputedTarget.id,
      openedByUserId: founder.id,
      status: DisputeStatus.OPEN,
      priority: DisputePriority.HIGH,
      title: 'Dispute / Raid Room Activation / Veltrix Genesis Week',
      description:
        'Creator missed the agreed raid window and operator wants to hold the spend until reach screenshots are verified.',
      openedAt: new Date('2026-04-19T11:10:00.000Z'),
    },
  });

  const educationLoop = await prisma.campaign.create({
    data: {
      organizationId: veltrixLabs.id,
      ownerUserId: founder.id,
      title: 'Education Conversion Loop',
      slug: 'education-conversion-loop',
      objective:
        'Turn top-of-funnel attention into product signups through explainers and newsletter follow-up.',
      brief:
        'Map onboarding friction into an education-first creator bundle that warms colder traffic before a direct CTA.',
      successMetric: 'First qualified SaaS signups from creator-led explainer content.',
      notes: 'Still missing the final package selection for the newsletter layer.',
      status: CampaignStatus.DRAFT,
      budget: 4200,
      currency: 'USD',
      startsAt: new Date('2026-05-02T00:00:00.000Z'),
      endsAt: new Date('2026-05-11T00:00:00.000Z'),
    },
  });

  const heldTarget = await prisma.campaignTarget.create({
    data: {
      campaignId: educationLoop.id,
      listingId: videoExplainerListing.id,
      packageId: explainerSeries.id,
      listingTitleSnapshot: videoExplainerListing.title,
      packageNameSnapshot: explainerSeries.name,
      notes: 'Waiting on revised delivery window.',
      status: CampaignTargetStatus.CONTACTED,
      quotedPrice: 5200,
      currency: 'USD',
    },
  });

  await prisma.escrowHold.create({
    data: {
      campaignTargetId: heldTarget.id,
      provider: FinanceProvider.LOCAL_MOCK,
      status: EscrowStatus.HELD,
      amount: 5200,
      currency: 'USD',
      note: 'Escrow funded and held while delivery timing is renegotiated.',
      fundedAt: new Date('2026-04-18T12:10:00.000Z'),
      heldAt: new Date('2026-04-18T13:00:00.000Z'),
    },
  });

  await prisma.payout.create({
    data: {
      campaignTargetId: heldTarget.id,
      provider: FinanceProvider.LOCAL_MOCK,
      status: PayoutStatus.HELD,
      amount: 5200,
      currency: 'USD',
      note: 'Held while delivery dates are reset.',
      heldAt: new Date('2026-04-18T13:00:00.000Z'),
    },
  });

  await prisma.campaignTarget.create({
    data: {
      campaignId: educationLoop.id,
      listingId: conversionBundle.id,
      listingTitleSnapshot: conversionBundle.title,
      notes: 'Need creator shortlist confirmation.',
      status: CampaignTargetStatus.TARGETED,
      quotedPrice: 1800,
      currency: 'USD',
    },
  });

  await prisma.financeEvent.createMany({
    data: [
      {
        campaignTargetId: approvedTarget.id,
        actorUserId: founder.id,
        provider: FinanceProvider.LOCAL_MOCK,
        type: FinanceEventType.ESCROW_FUNDED,
        amount: 1450,
        currency: 'USD',
        note: 'Launch-thread escrow funded and cleared.',
        occurredAt: new Date('2026-04-19T06:40:00.000Z'),
        metadata: {
          source: 'seed',
        },
      },
      {
        campaignTargetId: inReviewTarget.id,
        actorUserId: founder.id,
        provider: FinanceProvider.LOCAL_MOCK,
        type: FinanceEventType.ESCROW_FUNDED,
        amount: 2200,
        currency: 'USD',
        note: 'Funding pushed for the explainer target.',
        occurredAt: new Date('2026-04-19T08:20:00.000Z'),
        metadata: {
          source: 'seed',
        },
      },
      {
        campaignTargetId: heldTarget.id,
        actorUserId: founder.id,
        provider: FinanceProvider.LOCAL_MOCK,
        type: FinanceEventType.HOLD_APPLIED,
        amount: 5200,
        currency: 'USD',
        note: 'Applied manual hold until delivery dates are reset.',
        occurredAt: new Date('2026-04-18T13:00:00.000Z'),
        metadata: {
          source: 'seed',
        },
      },
      {
        campaignTargetId: disputedTarget.id,
        actorUserId: founder.id,
        disputeCaseId: dispute.id,
        provider: FinanceProvider.LOCAL_MOCK,
        type: FinanceEventType.DISPUTE_OPENED,
        amount: 680,
        currency: 'USD',
        note: 'Window missed, operator opened dispute.',
        occurredAt: new Date('2026-04-19T11:10:00.000Z'),
        metadata: {
          source: 'seed',
        },
      },
    ],
  });

  console.log('Veltrix Ads demo seed completed.');
  console.table([
    {
      user: founder.email,
      organization: veltrixLabs.slug,
      campaign: genesisWeek.slug,
    },
    {
      user: founder.email,
      organization: veltrixLabs.slug,
      campaign: educationLoop.slug,
    },
  ]);
}

async function cleanupSeedData() {
  await prisma.organization.deleteMany({
    where: {
      slug: {
        in: ['veltrix-labs', 'alpha-motion', 'signal-syndicate'],
      },
    },
  });

  await prisma.user.deleteMany({
    where: {
      email: {
        in: [
          'founder@veltrix.io',
          'ria@veltrix.io',
          'alpha@veltrix.io',
          'ops@signalsyndicate.io',
        ],
      },
    },
  });
}

main()
  .catch((error) => {
    console.error('Veltrix Ads demo seed failed.', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
