export type MarketplaceListing = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  type: string;
  status: string;
  basePrice: number;
  currency: string;
  packageCount: number;
  updatedAt: string;
  creatorAttached: boolean;
  organization: {
    id: string;
    name: string;
    slug: string;
    type: string;
  };
  creator: {
    id: string;
    handle: string | null;
    displayName: string | null;
    bio: string | null;
    niches: string[];
    verificationStatus: string;
    responseTimeHours: number | null;
    averageEngagement: number | null;
  } | null;
  packages: Array<{
    id: string;
    name: string;
    description: string;
    deliverables: string[];
    turnaroundDays: number | null;
    price: number;
    currency: string;
    status: string;
  }>;
};

export type CampaignSummary = {
  id: string;
  slug: string;
  title: string;
  objective: string;
  status: string;
  budget: number;
  currency: string;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
  targetCount: number;
  approvedTargets: number;
  organization: {
    id: string;
    name: string;
    slug: string;
    type: string;
  };
  owner: {
    id: string;
    email: string;
    displayName: string | null;
  };
};

export type CampaignProof = {
  id: string;
  label: string;
  url: string;
  note: string | null;
  status: string;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type CampaignSubmission = {
  id: string;
  headline: string;
  summary: string | null;
  internalNote: string | null;
  status: string;
  submittedAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
  submittedBy: {
    id: string;
    email: string;
    displayName: string | null;
  };
  proofs: CampaignProof[];
};

export type CampaignEscrow = {
  status: string;
  amount: number;
  currency: string;
  note: string | null;
  fundedAt: string | null;
  heldAt: string | null;
  releasedAt: string | null;
  disputedAt: string | null;
  refundedAt: string | null;
};

export type CampaignPayout = {
  status: string;
  amount: number;
  currency: string;
  note: string | null;
  readyAt: string | null;
  heldAt: string | null;
  releasedAt: string | null;
  disputedAt: string | null;
  refundedAt: string | null;
  releaseSubmissionId: string | null;
};

export type CampaignDetail = CampaignSummary & {
  viewerRole: string;
  brief: string | null;
  successMetric: string | null;
  notes: string | null;
  targets: Array<{
    id: string;
    status: string;
    notes: string | null;
    quotedPrice: number | null;
    currency: string | null;
    listingTitleSnapshot: string;
    packageNameSnapshot: string | null;
    listing: {
      id: string;
      slug: string;
      title: string;
      type: string;
      status: string;
      organization: {
        id: string;
        name: string;
        slug: string;
      };
      creator: {
        handle: string | null;
        displayName: string | null;
      } | null;
    };
    package: {
      id: string;
      name: string;
      price: number;
      currency: string;
      turnaroundDays: number | null;
      status: string;
    } | null;
    escrow: CampaignEscrow;
    payout: CampaignPayout;
    submissions: CampaignSubmission[];
  }>;
};

type MarketplaceCatalogResponse = {
  count: number;
  items: MarketplaceListing[];
};

type CampaignsResponse = {
  organization: {
    id: string;
    name: string;
    slug: string;
    type: string;
    billingEmail?: string | null;
    description?: string | null;
    externalPortalOrgId?: string | null;
  };
  viewerRole: string;
  summary: {
    total: number;
    draft: number;
    active: number;
    inReview: number;
    completed: number;
    canceled: number;
  };
  items: CampaignSummary[];
};

type AccessResponse = {
  user: {
    id: string;
    email: string;
    displayName: string | null;
    role: string;
    status: string;
  };
  creatorProfile: {
    id: string;
    handle: string | null;
    bio: string | null;
    niches: string[];
    verificationStatus: string;
    responseTimeHours: number | null;
    averageEngagement: number | null;
  } | null;
  activeOrganization: {
    membershipId: string;
    role: string;
    isDefault: boolean;
    organization: {
      id: string;
      name: string;
      slug: string;
      type: string;
      billingEmail: string | null;
      description: string | null;
      externalPortalOrgId: string | null;
    };
  } | null;
  organizations: Array<{
    membershipId: string;
    role: string;
    isDefault: boolean;
    organization: {
      id: string;
      name: string;
      slug: string;
      type: string;
      billingEmail: string | null;
      description: string | null;
      externalPortalOrgId: string | null;
    };
  }>;
};

type OrganizationListingsResponse = {
  organization: {
    id: string;
    name: string;
    slug: string;
    type: string;
    billingEmail: string | null;
    description: string | null;
    externalPortalOrgId: string | null;
  };
  viewerRole: string;
  summary: {
    total: number;
    published: number;
    draft: number;
    paused: number;
  };
  items: Array<{
    id: string;
    slug: string;
    title: string;
    summary: string;
    type: string;
    status: string;
    basePrice: number;
    currency: string;
    packageCount: number;
    updatedAt: string;
    creatorAttached: boolean;
  }>;
};

export type WorkspaceSnapshot = {
  mode: 'live' | 'fallback';
  userName: string;
  organizationName: string;
  organizationSlug: string;
  role: string;
  creatorStatus: string;
  note: string;
  summary: {
    total: number;
    published: number;
    draft: number;
    paused: number;
  };
  listings: OrganizationListingsResponse['items'];
};

export type CampaignBoardSnapshot = {
  mode: 'live' | 'fallback';
  organizationName: string;
  organizationSlug: string;
  viewerRole: string;
  note: string;
  summary: CampaignsResponse['summary'];
  items: CampaignSummary[];
};

export type DashboardData = {
  workspace: WorkspaceSnapshot;
  campaigns: CampaignBoardSnapshot;
  catalog: MarketplaceListing[];
  marketStats: Array<{
    label: string;
    value: string;
    detail: string;
  }>;
};

export type CampaignBuilderData = {
  workspace: WorkspaceSnapshot;
  catalog: MarketplaceListing[];
  note: string;
};

export type OperationsDispute = {
  id: string;
  status: string;
  priority: string;
  title: string;
  description: string | null;
  resolutionNote: string | null;
  openedAt: string;
  resolvedAt: string | null;
  openedBy: {
    id: string;
    email: string;
    displayName: string | null;
  } | null;
  target: {
    id: string;
    campaignSlug: string;
    campaignTitle: string;
    listingTitleSnapshot: string;
    quotedPrice: number;
    currency: string;
    payoutStatus: string;
  };
};

type OperationsOverviewResponse = Omit<OperationsOverview, 'mode'>;

export type OperationsTarget = {
  id: string;
  status: string;
  listingTitleSnapshot: string;
  packageNameSnapshot: string | null;
  quotedPrice: number;
  currency: string;
  campaign: {
    id: string;
    slug: string;
    title: string;
    status: string;
  };
  listing: {
    id: string;
    slug: string;
    title: string;
    type: string;
  };
  payout: {
    status: string;
    provider: string;
    readyAt: string | null;
    heldAt: string | null;
    releasedAt: string | null;
    note: string | null;
  };
  escrow: {
    status: string;
    provider: string;
    fundedAt: string | null;
    heldAt: string | null;
    note: string | null;
  };
  reviewQueue: {
    pendingSubmissions: number;
    pendingProofs: number;
  };
  activeDispute: OperationsDispute | null;
};

export type OperationsEvent = {
  id: string;
  type: string;
  provider: string;
  amount: number;
  currency: string;
  note: string | null;
  occurredAt: string;
  actor: {
    id: string;
    email: string;
    displayName: string | null;
  } | null;
  disputeId: string | null;
  target: {
    id: string;
    campaignSlug: string;
    campaignTitle: string;
    listingTitleSnapshot: string;
  };
};

export type OperationsOverview = {
  mode: 'live' | 'fallback';
  organization: {
    id: string;
    name: string;
    slug: string;
    type: string;
  };
  viewerRole: string;
  providerMode: string;
  note: string;
  summary: {
    openDisputes: number;
    investigatingDisputes: number;
    payoutReadyTargets: number;
    heldTargets: number;
    reviewQueueTargets: number;
  };
  queues: {
    disputes: OperationsDispute[];
    payoutReady: OperationsTarget[];
    held: OperationsTarget[];
    reviewQueue: OperationsTarget[];
    recentEvents: OperationsEvent[];
  };
};

const apiBaseUrl =
  process.env.VELTRIX_ADS_API_URL?.replace(/\/$/, '') || 'http://localhost:4001';
type ServerAuthHeaders =
  | {
      'x-veltrix-session-token': string;
    }
  | {
      'x-veltrix-user-email': string;
    };

const fallbackCatalog: MarketplaceListing[] = [
  {
    id: 'demo-listing-1',
    slug: 'founder-story-thread-pack',
    title: 'Founder Story Thread Pack',
    summary:
      'Narrative thread package aimed at early token communities that need a strong launch-week voice.',
    type: 'SOCIAL_POST',
    status: 'PUBLISHED',
    basePrice: 950,
    currency: 'USD',
    packageCount: 2,
    updatedAt: '2026-04-19T09:00:00.000Z',
    creatorAttached: true,
    organization: {
      id: 'demo-org-1',
      name: 'Veltrix Labs',
      slug: 'veltrix-labs',
      type: 'AGENCY',
    },
    creator: {
      id: 'demo-creator-1',
      handle: 'raidbyria',
      displayName: 'Ria Sol',
      bio: 'Web3 copy-led creator focused on launches, founder positioning, and community activation.',
      niches: ['launch strategy', 'token storytelling', 'community growth'],
      verificationStatus: 'VERIFIED',
      responseTimeHours: 8,
      averageEngagement: 6.4,
    },
    packages: [
      {
        id: 'demo-package-1',
        name: 'Launch Thread',
        description: 'One launch thread with CTA structure and revision pass.',
        deliverables: ['1 thread', '1 revision', 'launch CTA'],
        turnaroundDays: 2,
        price: 950,
        currency: 'USD',
        status: 'ACTIVE',
      },
      {
        id: 'demo-package-2',
        name: 'Launch Thread + Quote Support',
        description: 'Thread plus quote-post amplification for 48 hours.',
        deliverables: ['1 thread', '3 quote posts', 'launch CTA'],
        turnaroundDays: 3,
        price: 1450,
        currency: 'USD',
        status: 'ACTIVE',
      },
    ],
  },
  {
    id: 'demo-listing-2',
    slug: 'crypto-video-explainer-drop',
    title: 'Crypto Video Explainer Drop',
    summary:
      'Short-form creator package for simplifying protocol updates or major product launches.',
    type: 'VIDEO',
    status: 'PUBLISHED',
    basePrice: 2200,
    currency: 'USD',
    packageCount: 2,
    updatedAt: '2026-04-18T16:40:00.000Z',
    creatorAttached: true,
    organization: {
      id: 'demo-org-2',
      name: 'Alpha Motion',
      slug: 'alpha-motion',
      type: 'CREATOR',
    },
    creator: {
      id: 'demo-creator-2',
      handle: 'alphamotion',
      displayName: 'Alpha Motion',
      bio: 'Video-led creator turning dense protocol updates into creator-native explainers.',
      niches: ['video', 'education', 'protocol launches'],
      verificationStatus: 'VERIFIED',
      responseTimeHours: 24,
      averageEngagement: 8.1,
    },
    packages: [
      {
        id: 'demo-package-3',
        name: 'One Explainer',
        description:
          'One edited short-form explainer optimized for X and Telegram recuts.',
        deliverables: ['1 short-form video', 'caption copy', 'thumbnail frame'],
        turnaroundDays: 4,
        price: 2200,
        currency: 'USD',
        status: 'ACTIVE',
      },
      {
        id: 'demo-package-4',
        name: 'Explainer Series',
        description:
          'Three-part explainer series for launch week with pinned rollout plan.',
        deliverables: ['3 videos', 'rollout plan', 'caption pack'],
        turnaroundDays: 6,
        price: 5200,
        currency: 'USD',
        status: 'ACTIVE',
      },
    ],
  },
  {
    id: 'demo-listing-3',
    slug: 'raid-room-activation',
    title: 'Raid Room Activation',
    summary:
      'Coordinated raid package to turn key moments into visible social proof during launch windows.',
    type: 'RAID',
    status: 'PUBLISHED',
    basePrice: 680,
    currency: 'USD',
    packageCount: 1,
    updatedAt: '2026-04-17T13:10:00.000Z',
    creatorAttached: false,
    organization: {
      id: 'demo-org-3',
      name: 'Signal Syndicate',
      slug: 'signal-syndicate',
      type: 'MEDIA',
    },
    creator: null,
    packages: [
      {
        id: 'demo-package-5',
        name: 'Raid Sprint',
        description:
          '90-minute operator-run raid room with tracked posting window.',
        deliverables: ['raid room', 'operator moderation', 'post window report'],
        turnaroundDays: 1,
        price: 680,
        currency: 'USD',
        status: 'ACTIVE',
      },
    ],
  },
];

const fallbackWorkspace: WorkspaceSnapshot = {
  mode: 'fallback',
  userName: 'Veltrix Operator',
  organizationName: 'Veltrix Labs',
  organizationSlug: 'veltrix-labs',
  role: 'OWNER',
  creatorStatus: 'Bootstrap mode',
  note: 'API is not returning a live workspace yet, so this shell is showing seeded operator data.',
  summary: {
    total: 3,
    published: 2,
    draft: 1,
    paused: 0,
  },
  listings: [
    {
      id: 'demo-managed-1',
      slug: 'founder-story-thread-pack',
      title: 'Founder Story Thread Pack',
      summary: 'Narrative launch listing for founder-led campaigns.',
      type: 'SOCIAL_POST',
      status: 'PUBLISHED',
      basePrice: 950,
      currency: 'USD',
      packageCount: 2,
      updatedAt: '2026-04-19T09:00:00.000Z',
      creatorAttached: true,
    },
    {
      id: 'demo-managed-2',
      slug: 'community-conversion-bundle',
      title: 'Community Conversion Bundle',
      summary: 'Education-first offer for turning awareness into app signups.',
      type: 'NEWSLETTER',
      status: 'DRAFT',
      basePrice: 1800,
      currency: 'USD',
      packageCount: 3,
      updatedAt: '2026-04-18T11:20:00.000Z',
      creatorAttached: false,
    },
    {
      id: 'demo-managed-3',
      slug: 'token-launch-countdown-room',
      title: 'Token Launch Countdown Room',
      summary: 'Live countdown room and raid prep for launch-hour coordination.',
      type: 'RAID',
      status: 'PUBLISHED',
      basePrice: 1200,
      currency: 'USD',
      packageCount: 1,
      updatedAt: '2026-04-17T18:45:00.000Z',
      creatorAttached: false,
    },
  ],
};

const fallbackCampaignDetails: CampaignDetail[] = [
  {
    id: 'demo-campaign-1',
    slug: 'veltrix-genesis-week',
    title: 'Veltrix Genesis Week',
    objective: 'Launch Veltrix Ads with visible social proof and founder-led storytelling.',
    status: 'ACTIVE',
    budget: 6200,
    currency: 'USD',
    startsAt: '2026-04-22T00:00:00.000Z',
    endsAt: '2026-04-29T00:00:00.000Z',
    createdAt: '2026-04-18T10:00:00.000Z',
    updatedAt: '2026-04-19T08:20:00.000Z',
    targetCount: 3,
    approvedTargets: 1,
    organization: {
      id: 'demo-org-1',
      name: 'Veltrix Labs',
      slug: 'veltrix-labs',
      type: 'AGENCY',
    },
    owner: {
      id: 'demo-owner-1',
      email: 'founder@veltrix.io',
      displayName: 'Veltrix Founder',
    },
    viewerRole: 'OWNER',
    brief:
      'Drive narrative saturation across X and Telegram during launch week, with clear conversion hooks into the portal ecosystem.',
    successMetric: 'Qualified founder conversations and marketplace pilot bookings.',
    notes: 'Prioritize creators who can translate product complexity into high-trust operator language.',
    targets: [
      {
        id: 'demo-target-1',
        status: 'APPROVED',
        notes: 'Use as hero storytelling asset on day one.',
        quotedPrice: 1450,
        currency: 'USD',
        listingTitleSnapshot: 'Founder Story Thread Pack',
        packageNameSnapshot: 'Launch Thread + Quote Support',
        listing: {
          id: 'demo-listing-1',
          slug: 'founder-story-thread-pack',
          title: 'Founder Story Thread Pack',
          type: 'SOCIAL_POST',
          status: 'PUBLISHED',
          organization: {
            id: 'demo-org-1',
            name: 'Veltrix Labs',
            slug: 'veltrix-labs',
          },
          creator: {
            handle: 'raidbyria',
            displayName: 'Ria Sol',
          },
        },
        package: {
          id: 'demo-package-2',
          name: 'Launch Thread + Quote Support',
          price: 1450,
          currency: 'USD',
          turnaroundDays: 3,
          status: 'ACTIVE',
        },
        escrow: {
          status: 'FUNDED',
          amount: 1450,
          currency: 'USD',
          note: 'Launch budget is funded and cleared for operator release.',
          fundedAt: '2026-04-19T06:40:00.000Z',
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
        },
        payout: {
          status: 'READY',
          amount: 1450,
          currency: 'USD',
          note: 'All proofs verified and payout can be released on command.',
          readyAt: '2026-04-19T09:10:00.000Z',
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
          releaseSubmissionId: null,
        },
        submissions: [
          {
            id: 'demo-submission-1',
            headline: 'Founder launch thread approved for day one',
            summary:
              'Thread draft and quote-support cadence are aligned to the launch window with conversion CTA toward pilot bookings.',
            internalNote: 'Keep this pinned in the day-one runbook.',
            status: 'APPROVED',
            submittedAt: '2026-04-19T07:30:00.000Z',
            reviewedAt: '2026-04-19T09:10:00.000Z',
            reviewNote: 'Approved without revisions. Schedule into launch calendar.',
            submittedBy: {
              id: 'demo-owner-1',
              email: 'founder@veltrix.io',
              displayName: 'Veltrix Founder',
            },
            proofs: [
              {
                id: 'demo-proof-1',
                label: 'Thread draft',
                url: 'https://example.com/veltrix/thread-draft',
                note: 'Draft copy deck with CTA framing.',
                status: 'VERIFIED',
                reviewNote: 'Copy and CTA approved for release.',
                reviewedAt: '2026-04-19T08:50:00.000Z',
                createdAt: '2026-04-19T07:31:00.000Z',
              },
              {
                id: 'demo-proof-2',
                label: 'Quote support plan',
                url: 'https://example.com/veltrix/quote-support',
                note: 'Two-day quote-post schedule.',
                status: 'VERIFIED',
                reviewNote: 'Support cadence cleared for day-one amplification.',
                reviewedAt: '2026-04-19T08:58:00.000Z',
                createdAt: '2026-04-19T07:35:00.000Z',
              },
            ],
          },
        ],
      },
      {
        id: 'demo-target-2',
        status: 'IN_PROGRESS',
        notes: 'Hold for protocol explainer on day three.',
        quotedPrice: 2200,
        currency: 'USD',
        listingTitleSnapshot: 'Crypto Video Explainer Drop',
        packageNameSnapshot: 'One Explainer',
        listing: {
          id: 'demo-listing-2',
          slug: 'crypto-video-explainer-drop',
          title: 'Crypto Video Explainer Drop',
          type: 'VIDEO',
          status: 'PUBLISHED',
          organization: {
            id: 'demo-org-2',
            name: 'Alpha Motion',
            slug: 'alpha-motion',
          },
          creator: {
            handle: 'alphamotion',
            displayName: 'Alpha Motion',
          },
        },
        package: {
          id: 'demo-package-3',
          name: 'One Explainer',
          price: 2200,
          currency: 'USD',
          turnaroundDays: 4,
          status: 'ACTIVE',
        },
        escrow: {
          status: 'FUNDED',
          amount: 2200,
          currency: 'USD',
          note: 'Escrow is funded, but release is blocked until proof review clears.',
          fundedAt: '2026-04-19T08:20:00.000Z',
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
        },
        payout: {
          status: 'PENDING',
          amount: 2200,
          currency: 'USD',
          note: 'Submission exists, but payout is still waiting on proof verification.',
          readyAt: null,
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
          releaseSubmissionId: null,
        },
        submissions: [
          {
            id: 'demo-submission-2',
            headline: 'Video explainer storyboard in review',
            summary:
              'Initial storyboard is ready, waiting on final protocol screenshots and CTA screen.',
            internalNote: 'Need screenshots from product team before creator lock.',
            status: 'SUBMITTED',
            submittedAt: '2026-04-19T10:20:00.000Z',
            reviewedAt: null,
            reviewNote: null,
            submittedBy: {
              id: 'demo-owner-1',
              email: 'founder@veltrix.io',
              displayName: 'Veltrix Founder',
            },
            proofs: [
              {
                id: 'demo-proof-3',
                label: 'Storyboard board',
                url: 'https://example.com/veltrix/storyboard',
                note: 'Frame-by-frame outline for the explainer.',
                status: 'PENDING',
                reviewNote: null,
                reviewedAt: null,
                createdAt: '2026-04-19T10:22:00.000Z',
              },
            ],
          },
        ],
      },
      {
        id: 'demo-target-3',
        status: 'TARGETED',
        notes: 'Keep on standby for launch-day amplification.',
        quotedPrice: 680,
        currency: 'USD',
        listingTitleSnapshot: 'Raid Room Activation',
        packageNameSnapshot: 'Raid Sprint',
        listing: {
          id: 'demo-listing-3',
          slug: 'raid-room-activation',
          title: 'Raid Room Activation',
          type: 'RAID',
          status: 'PUBLISHED',
          organization: {
            id: 'demo-org-3',
            name: 'Signal Syndicate',
            slug: 'signal-syndicate',
          },
          creator: null,
        },
        package: {
          id: 'demo-package-5',
          name: 'Raid Sprint',
          price: 680,
          currency: 'USD',
          turnaroundDays: 1,
          status: 'ACTIVE',
        },
        escrow: {
          status: 'PENDING',
          amount: 680,
          currency: 'USD',
          note: 'Funding has not been pushed into escrow yet.',
          fundedAt: null,
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
        },
        payout: {
          status: 'PENDING',
          amount: 680,
          currency: 'USD',
          note: null,
          readyAt: null,
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
          releaseSubmissionId: null,
        },
        submissions: [],
      },
    ],
  },
  {
    id: 'demo-campaign-2',
    slug: 'education-conversion-loop',
    title: 'Education Conversion Loop',
    objective: 'Turn top-of-funnel attention into product signups through explainers and follow-up newsletter placements.',
    status: 'DRAFT',
    budget: 4200,
    currency: 'USD',
    startsAt: '2026-05-02T00:00:00.000Z',
    endsAt: '2026-05-11T00:00:00.000Z',
    createdAt: '2026-04-17T14:15:00.000Z',
    updatedAt: '2026-04-18T11:10:00.000Z',
    targetCount: 2,
    approvedTargets: 0,
    organization: {
      id: 'demo-org-1',
      name: 'Veltrix Labs',
      slug: 'veltrix-labs',
      type: 'AGENCY',
    },
    owner: {
      id: 'demo-owner-1',
      email: 'founder@veltrix.io',
      displayName: 'Veltrix Founder',
    },
    viewerRole: 'OWNER',
    brief:
      'Map onboarding friction into an education-first creator bundle that can warm up colder traffic before a direct CTA.',
    successMetric: 'First qualified SaaS signups from creator-led explainer content.',
    notes: 'Still missing the final package selection for the newsletter layer.',
    targets: [
      {
        id: 'demo-target-4',
        status: 'CONTACTED',
        notes: 'Waiting on revised delivery window.',
        quotedPrice: 5200,
        currency: 'USD',
        listingTitleSnapshot: 'Crypto Video Explainer Drop',
        packageNameSnapshot: 'Explainer Series',
        listing: {
          id: 'demo-listing-2',
          slug: 'crypto-video-explainer-drop',
          title: 'Crypto Video Explainer Drop',
          type: 'VIDEO',
          status: 'PUBLISHED',
          organization: {
            id: 'demo-org-2',
            name: 'Alpha Motion',
            slug: 'alpha-motion',
          },
          creator: {
            handle: 'alphamotion',
            displayName: 'Alpha Motion',
          },
        },
        package: {
          id: 'demo-package-4',
          name: 'Explainer Series',
          price: 5200,
          currency: 'USD',
          turnaroundDays: 6,
          status: 'ACTIVE',
        },
        escrow: {
          status: 'PENDING',
          amount: 5200,
          currency: 'USD',
          note: 'Awaiting creator timing confirmation before funding the hold.',
          fundedAt: null,
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
        },
        payout: {
          status: 'PENDING',
          amount: 5200,
          currency: 'USD',
          note: null,
          readyAt: null,
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
          releaseSubmissionId: null,
        },
        submissions: [],
      },
      {
        id: 'demo-target-5',
        status: 'TARGETED',
        notes: 'Need creator shortlist confirmation.',
        quotedPrice: 1800,
        currency: 'USD',
        listingTitleSnapshot: 'Community Conversion Bundle',
        packageNameSnapshot: null,
        listing: {
          id: 'demo-managed-2',
          slug: 'community-conversion-bundle',
          title: 'Community Conversion Bundle',
          type: 'NEWSLETTER',
          status: 'DRAFT',
          organization: {
            id: 'demo-org-1',
            name: 'Veltrix Labs',
            slug: 'veltrix-labs',
          },
          creator: null,
        },
        package: null,
        escrow: {
          status: 'PENDING',
          amount: 1800,
          currency: 'USD',
          note: 'Funding will happen after creator shortlist is approved.',
          fundedAt: null,
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
        },
        payout: {
          status: 'PENDING',
          amount: 1800,
          currency: 'USD',
          note: null,
          readyAt: null,
          heldAt: null,
          releasedAt: null,
          disputedAt: null,
          refundedAt: null,
          releaseSubmissionId: null,
        },
        submissions: [],
      },
    ],
  },
];

const fallbackCampaignBoard: CampaignBoardSnapshot = {
  mode: 'fallback',
  organizationName: 'Veltrix Labs',
  organizationSlug: 'veltrix-labs',
  viewerRole: 'OWNER',
  note: 'Campaign board is seeded locally until the live API returns organization campaigns.',
  summary: {
    total: fallbackCampaignDetails.length,
    draft: fallbackCampaignDetails.filter((campaign) => campaign.status === 'DRAFT')
      .length,
    active: fallbackCampaignDetails.filter((campaign) => campaign.status === 'ACTIVE')
      .length,
    inReview: fallbackCampaignDetails.filter(
      (campaign) => campaign.status === 'IN_REVIEW',
    ).length,
    completed: fallbackCampaignDetails.filter(
      (campaign) => campaign.status === 'COMPLETED',
    ).length,
    canceled: fallbackCampaignDetails.filter(
      (campaign) => campaign.status === 'CANCELED',
    ).length,
  },
  items: fallbackCampaignDetails.map(toCampaignSummary),
};

const fallbackOperationsOverview: OperationsOverview = {
  mode: 'fallback',
  organization: {
    id: 'demo-org-1',
    name: 'Veltrix Labs',
    slug: 'veltrix-labs',
    type: 'AGENCY',
  },
  viewerRole: 'OWNER',
  providerMode: 'LOCAL_MOCK',
  note: 'Operations is running on seeded local data until the live API and seed set respond.',
  summary: {
    openDisputes: 1,
    investigatingDisputes: 0,
    payoutReadyTargets: 1,
    heldTargets: 1,
    reviewQueueTargets: 1,
  },
  queues: {
    disputes: [
      {
        id: 'demo-dispute-1',
        status: 'OPEN',
        priority: 'HIGH',
        title: 'Dispute / Raid Room Activation / Veltrix Genesis Week',
        description:
          'Creator missed the agreed raid window and operator wants to hold the spend until reach screenshots are verified.',
        resolutionNote: null,
        openedAt: '2026-04-19T11:10:00.000Z',
        resolvedAt: null,
        openedBy: {
          id: 'demo-owner-1',
          email: 'founder@veltrix.io',
          displayName: 'Veltrix Founder',
        },
        target: {
          id: 'demo-target-3',
          campaignSlug: 'veltrix-genesis-week',
          campaignTitle: 'Veltrix Genesis Week',
          listingTitleSnapshot: 'Raid Room Activation',
          quotedPrice: 680,
          currency: 'USD',
          payoutStatus: 'DISPUTED',
        },
      },
    ],
    payoutReady: [
      {
        id: 'demo-target-1',
        status: 'APPROVED',
        listingTitleSnapshot: 'Founder Story Thread Pack',
        packageNameSnapshot: 'Launch Thread + Quote Support',
        quotedPrice: 1450,
        currency: 'USD',
        campaign: {
          id: 'demo-campaign-1',
          slug: 'veltrix-genesis-week',
          title: 'Veltrix Genesis Week',
          status: 'ACTIVE',
        },
        listing: {
          id: 'demo-listing-1',
          slug: 'founder-story-thread-pack',
          title: 'Founder Story Thread Pack',
          type: 'SOCIAL_POST',
        },
        payout: {
          status: 'READY',
          provider: 'LOCAL_MOCK',
          readyAt: '2026-04-19T09:10:00.000Z',
          heldAt: null,
          releasedAt: null,
          note: 'Ready for manual release after final launch-go check.',
        },
        escrow: {
          status: 'FUNDED',
          provider: 'LOCAL_MOCK',
          fundedAt: '2026-04-19T06:40:00.000Z',
          heldAt: null,
          note: 'Escrow funded by operator.',
        },
        reviewQueue: {
          pendingSubmissions: 0,
          pendingProofs: 0,
        },
        activeDispute: null,
      },
    ],
    held: [
      {
        id: 'demo-target-4',
        status: 'CONTACTED',
        listingTitleSnapshot: 'Crypto Video Explainer Drop',
        packageNameSnapshot: 'Explainer Series',
        quotedPrice: 5200,
        currency: 'USD',
        campaign: {
          id: 'demo-campaign-2',
          slug: 'education-conversion-loop',
          title: 'Education Conversion Loop',
          status: 'DRAFT',
        },
        listing: {
          id: 'demo-listing-2',
          slug: 'crypto-video-explainer-drop',
          title: 'Crypto Video Explainer Drop',
          type: 'VIDEO',
        },
        payout: {
          status: 'HELD',
          provider: 'LOCAL_MOCK',
          readyAt: null,
          heldAt: '2026-04-18T13:00:00.000Z',
          releasedAt: null,
          note: 'Held while delivery timing is renegotiated.',
        },
        escrow: {
          status: 'HELD',
          provider: 'LOCAL_MOCK',
          fundedAt: '2026-04-18T12:10:00.000Z',
          heldAt: '2026-04-18T13:00:00.000Z',
          note: 'Finance hold applied pending revised dates.',
        },
        reviewQueue: {
          pendingSubmissions: 0,
          pendingProofs: 0,
        },
        activeDispute: null,
      },
    ],
    reviewQueue: [
      {
        id: 'demo-target-2',
        status: 'IN_PROGRESS',
        listingTitleSnapshot: 'Crypto Video Explainer Drop',
        packageNameSnapshot: 'One Explainer',
        quotedPrice: 2200,
        currency: 'USD',
        campaign: {
          id: 'demo-campaign-1',
          slug: 'veltrix-genesis-week',
          title: 'Veltrix Genesis Week',
          status: 'ACTIVE',
        },
        listing: {
          id: 'demo-listing-2',
          slug: 'crypto-video-explainer-drop',
          title: 'Crypto Video Explainer Drop',
          type: 'VIDEO',
        },
        payout: {
          status: 'PENDING',
          provider: 'LOCAL_MOCK',
          readyAt: null,
          heldAt: null,
          releasedAt: null,
          note: 'Waiting on storyboard proof review.',
        },
        escrow: {
          status: 'FUNDED',
          provider: 'LOCAL_MOCK',
          fundedAt: '2026-04-19T08:20:00.000Z',
          heldAt: null,
          note: 'Escrow funded and waiting on proof clearance.',
        },
        reviewQueue: {
          pendingSubmissions: 1,
          pendingProofs: 1,
        },
        activeDispute: null,
      },
    ],
    recentEvents: [
      {
        id: 'demo-event-1',
        type: 'DISPUTE_OPENED',
        provider: 'LOCAL_MOCK',
        amount: 680,
        currency: 'USD',
        note: 'Window missed, operator opened dispute.',
        occurredAt: '2026-04-19T11:10:00.000Z',
        actor: {
          id: 'demo-owner-1',
          email: 'founder@veltrix.io',
          displayName: 'Veltrix Founder',
        },
        disputeId: 'demo-dispute-1',
        target: {
          id: 'demo-target-3',
          campaignSlug: 'veltrix-genesis-week',
          campaignTitle: 'Veltrix Genesis Week',
          listingTitleSnapshot: 'Raid Room Activation',
        },
      },
      {
        id: 'demo-event-2',
        type: 'HOLD_APPLIED',
        provider: 'LOCAL_MOCK',
        amount: 5200,
        currency: 'USD',
        note: 'Applied manual hold until delivery dates are reset.',
        occurredAt: '2026-04-18T13:00:00.000Z',
        actor: {
          id: 'demo-owner-1',
          email: 'founder@veltrix.io',
          displayName: 'Veltrix Founder',
        },
        disputeId: null,
        target: {
          id: 'demo-target-4',
          campaignSlug: 'education-conversion-loop',
          campaignTitle: 'Education Conversion Loop',
          listingTitleSnapshot: 'Crypto Video Explainer Drop',
        },
      },
      {
        id: 'demo-event-3',
        type: 'ESCROW_FUNDED',
        provider: 'LOCAL_MOCK',
        amount: 2200,
        currency: 'USD',
        note: 'Funding pushed for the explainer target.',
        occurredAt: '2026-04-19T08:20:00.000Z',
        actor: {
          id: 'demo-owner-1',
          email: 'founder@veltrix.io',
          displayName: 'Veltrix Founder',
        },
        disputeId: null,
        target: {
          id: 'demo-target-2',
          campaignSlug: 'veltrix-genesis-week',
          campaignTitle: 'Veltrix Genesis Week',
          listingTitleSnapshot: 'Crypto Video Explainer Drop',
        },
      },
      {
        id: 'demo-event-4',
        type: 'ESCROW_FUNDED',
        provider: 'LOCAL_MOCK',
        amount: 1450,
        currency: 'USD',
        note: 'Launch-thread escrow funded and cleared.',
        occurredAt: '2026-04-19T06:40:00.000Z',
        actor: {
          id: 'demo-owner-1',
          email: 'founder@veltrix.io',
          displayName: 'Veltrix Founder',
        },
        disputeId: null,
        target: {
          id: 'demo-target-1',
          campaignSlug: 'veltrix-genesis-week',
          campaignTitle: 'Veltrix Genesis Week',
          listingTitleSnapshot: 'Founder Story Thread Pack',
        },
      },
    ],
  },
};

function getPreferredMembership(access: AccessResponse | null) {
  return access?.activeOrganization ?? access?.organizations[0] ?? null;
}

function createProtectedWorkspaceSnapshot(
  note: string,
  access: AccessResponse | null,
): WorkspaceSnapshot {
  const membership = getPreferredMembership(access);

  return {
    mode: "live",
    userName: access?.user.displayName || access?.user.email || "Veltrix member",
    organizationName: membership?.organization.name || "Workspace setup required",
    organizationSlug: membership?.organization.slug || "workspace-pending",
    role: membership?.role || "MEMBER",
    creatorStatus: access?.creatorProfile?.verificationStatus || "No creator profile",
    note,
    summary: {
      total: 0,
      published: 0,
      draft: 0,
      paused: 0,
    },
    listings: [],
  };
}

function createProtectedCampaignBoardSnapshot(
  note: string,
  access: AccessResponse | null,
): CampaignBoardSnapshot {
  const membership = getPreferredMembership(access);

  return {
    mode: "live",
    organizationName: membership?.organization.name || "Workspace setup required",
    organizationSlug: membership?.organization.slug || "workspace-pending",
    viewerRole: membership?.role || "MEMBER",
    note,
    summary: {
      total: 0,
      draft: 0,
      active: 0,
      inReview: 0,
      completed: 0,
      canceled: 0,
    },
    items: [],
  };
}

function createProtectedOperationsOverview(
  note: string,
  access: AccessResponse | null,
): OperationsOverview {
  const membership = getPreferredMembership(access);

  return {
    mode: "live",
    organization: {
      id: membership?.organization.id || "workspace-pending",
      name: membership?.organization.name || "Workspace setup required",
      slug: membership?.organization.slug || "workspace-pending",
      type: membership?.organization.type || "UNKNOWN",
    },
    viewerRole: membership?.role || "MEMBER",
    providerMode: "UNAVAILABLE",
    note,
    summary: {
      openDisputes: 0,
      investigatingDisputes: 0,
      payoutReadyTargets: 0,
      heldTargets: 0,
      reviewQueueTargets: 0,
    },
    queues: {
      disputes: [],
      payoutReady: [],
      held: [],
      reviewQueue: [],
      recentEvents: [],
    },
  };
}

export async function getDashboardData(
  authHeaders: ServerAuthHeaders | null = null,
): Promise<DashboardData> {
  const [catalogResponse, access] = await Promise.all([
    getMarketplaceCatalog(),
    authHeaders ? getAccessContext(authHeaders) : Promise.resolve(null),
  ]);

  const [workspace, campaigns] = authHeaders
    ? await Promise.all([
        getLiveWorkspace(access, authHeaders),
        getLiveCampaignBoard(access, authHeaders),
      ])
    : [fallbackWorkspace, fallbackCampaignBoard];

  const catalog = catalogResponse?.items?.length
    ? catalogResponse.items
    : fallbackCatalog;

  const marketStats = [
    {
      label: 'Published supply',
      value: `${catalog.filter((listing) => listing.status === 'PUBLISHED').length}`,
      detail: 'Listings currently visible in the marketplace feed.',
    },
    {
      label: 'Average ticket',
      value: formatCurrency(
        Math.round(
          catalog.reduce((sum, listing) => sum + listing.basePrice, 0) /
            Math.max(catalog.length, 1),
        ),
      ),
      detail: 'Current midpoint for the visible listing floor.',
    },
    {
      label: 'Verified creators',
      value: `${catalog.filter(
        (listing) => listing.creator?.verificationStatus === 'VERIFIED',
      ).length}`,
      detail: 'Visible creators with a verified status on the feed.',
    },
  ];

  return {
    workspace,
    campaigns,
    catalog,
    marketStats,
  };
}

export async function getCampaignBuilderData(
  authHeaders: ServerAuthHeaders | null = null,
): Promise<CampaignBuilderData> {
  const [catalogResponse, access] = await Promise.all([
    getMarketplaceCatalog(18),
    authHeaders ? getAccessContext(authHeaders) : Promise.resolve(null),
  ]);

  const workspace = authHeaders
    ? await getLiveWorkspace(access, authHeaders)
    : fallbackWorkspace;
  const catalog = catalogResponse?.items?.length
    ? catalogResponse.items
    : fallbackCatalog;

  return {
    workspace,
    catalog,
    note:
      authHeaders
        ? "Selections and payloads will post against the live API using your active session once workspace access is ready."
        : "You are composing against seeded fallback supply until the live API responds.",
  };
}

export async function getOperationsOverview(
  authHeaders: ServerAuthHeaders | null = null,
): Promise<OperationsOverview> {
  if (!authHeaders) {
    return fallbackOperationsOverview;
  }

  const access = await getAccessContext(authHeaders);
  return getLiveOperationsOverview(access, authHeaders);
}

export async function getMarketplaceListing(slug: string) {
  const liveListing = await fetchJson<MarketplaceListing>(
    `/marketplace/listings/${slug}`,
  );

  return liveListing ?? fallbackCatalog.find((listing) => listing.slug === slug) ?? null;
}

export async function getCampaign(
  slug: string,
  authHeaders: ServerAuthHeaders | null = null,
) {
  if (!authHeaders) {
    return fallbackCampaignDetails.find((campaign) => campaign.slug === slug) ?? null;
  }

  return fetchJson<CampaignDetail>(`/campaigns/${slug}`, {
    headers: authHeaders,
  });
}

async function getMarketplaceCatalog(limit = 6) {
  return fetchJson<MarketplaceCatalogResponse>(
    `/marketplace/listings?limit=${limit}`,
  );
}

async function getAccessContext(authHeaders: ServerAuthHeaders | null) {
  if (!authHeaders) {
    return null;
  }

  return fetchJson<AccessResponse>('/auth/session', {
    headers: authHeaders,
  });
}

async function getLiveWorkspace(
  access: AccessResponse | null,
  authHeaders: ServerAuthHeaders | null,
): Promise<WorkspaceSnapshot> {
  const activeOrganization = getPreferredMembership(access);

  if (!authHeaders) {
    return fallbackWorkspace;
  }

  if (!access) {
    return createProtectedWorkspaceSnapshot(
      "Your session is valid, but workspace access could not be resolved right now. Refresh and try again.",
      null,
    );
  }

  if (!activeOrganization) {
    return createProtectedWorkspaceSnapshot(
      "You are signed in, but no active organization is configured yet. Bootstrap or join an organization to unlock the workspace.",
      access,
    );
  }

  const liveListings = await fetchJson<OrganizationListingsResponse>(
    `/marketplace/organizations/${activeOrganization.organization.slug}/listings`,
    {
      headers: authHeaders,
    },
  );

  if (!liveListings) {
    return createProtectedWorkspaceSnapshot(
      "Workspace auth is live, but organization listing data is unavailable right now.",
      access,
    );
  }

  return {
    mode: 'live',
    userName: access.user.displayName || access.user.email,
    organizationName: liveListings.organization.name,
    organizationSlug: liveListings.organization.slug,
    role: liveListings.viewerRole,
    creatorStatus: access.creatorProfile?.verificationStatus || 'No creator profile',
    note: 'Workspace is reading from the live API using your signed-in session.',
    summary: liveListings.summary,
    listings: liveListings.items,
  };
}

async function getLiveCampaignBoard(
  access: AccessResponse | null,
  authHeaders: ServerAuthHeaders | null,
): Promise<CampaignBoardSnapshot> {
  const activeOrganization = getPreferredMembership(access);

  if (!authHeaders) {
    return fallbackCampaignBoard;
  }

  if (!access) {
    return createProtectedCampaignBoardSnapshot(
      "Your session is valid, but campaign access could not be resolved right now. Refresh and try again.",
      null,
    );
  }

  if (!activeOrganization) {
    return createProtectedCampaignBoardSnapshot(
      "You are signed in, but no active organization is configured yet. Create or join one before launching campaigns.",
      access,
    );
  }

  const liveCampaigns = await fetchJson<CampaignsResponse>('/campaigns', {
    headers: authHeaders,
  });

  if (!liveCampaigns) {
    return createProtectedCampaignBoardSnapshot(
      "Campaign auth is live, but organization campaign data is unavailable right now.",
      access,
    );
  }

  return {
    mode: 'live',
    organizationName: liveCampaigns.organization.name,
    organizationSlug: liveCampaigns.organization.slug,
    viewerRole: liveCampaigns.viewerRole,
    note: 'Campaign board is reading from the live API for the active organization.',
    summary: liveCampaigns.summary,
    items: liveCampaigns.items,
  };
}

async function getLiveOperationsOverview(
  access: AccessResponse | null,
  authHeaders: ServerAuthHeaders | null,
): Promise<OperationsOverview> {
  const activeOrganization = getPreferredMembership(access);

  if (!authHeaders) {
    return fallbackOperationsOverview;
  }

  if (!access) {
    return createProtectedOperationsOverview(
      "Your session is valid, but operations access could not be resolved right now. Refresh and try again.",
      null,
    );
  }

  if (!activeOrganization) {
    return createProtectedOperationsOverview(
      "You are signed in, but no active organization is configured yet. Operations becomes available after workspace setup.",
      access,
    );
  }

  const liveOverview = await fetchJson<OperationsOverviewResponse>(
    '/ops/overview',
    {
      headers: authHeaders,
    },
  );

  if (!liveOverview) {
    return createProtectedOperationsOverview(
      "Ops auth is live, but queue data is unavailable right now.",
      access,
    );
  }

  return {
    mode: 'live',
    ...liveOverview,
  };
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(1800),
      headers: {
        'content-type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export function formatCurrency(value: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatListingType(value: string) {
  return formatEnumLabel(value);
}

export function formatCampaignStatus(value: string) {
  return formatEnumLabel(value);
}

export function formatSubmissionStatus(value: string) {
  return formatEnumLabel(value);
}

export function formatProofStatus(value: string) {
  return formatEnumLabel(value);
}

export function formatEscrowStatus(value: string) {
  return formatEnumLabel(value);
}

export function formatPayoutStatus(value: string) {
  return formatEnumLabel(value);
}

export function formatDisputeStatus(value: string) {
  return formatEnumLabel(value);
}

export function formatDisputePriority(value: string) {
  return formatEnumLabel(value);
}

export function formatFinanceEventType(value: string) {
  return formatEnumLabel(value);
}

export function formatProviderLabel(value: string) {
  return formatEnumLabel(value);
}

export function formatCampaignWindow(
  startsAt: string | null,
  endsAt: string | null,
) {
  if (!startsAt && !endsAt) {
    return 'Open window';
  }

  if (startsAt && endsAt) {
    return `${formatRelativeDate(startsAt)} - ${formatRelativeDate(endsAt)}`;
  }

  if (startsAt) {
    return `Starts ${formatRelativeDate(startsAt)}`;
  }

  return `Ends ${formatRelativeDate(endsAt!)}`;
}

export function formatRelativeDate(value: string) {
  const date = new Date(value);

  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function formatDateTime(value: string) {
  const date = new Date(value);

  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatEnumLabel(value: string) {
  return value
    .toLowerCase()
    .split('_')
    .map((segment) => segment[0]?.toUpperCase() + segment.slice(1))
    .join(' ');
}

function toCampaignSummary(campaign: CampaignDetail): CampaignSummary {
  return {
    id: campaign.id,
    slug: campaign.slug,
    title: campaign.title,
    objective: campaign.objective,
    status: campaign.status,
    budget: campaign.budget,
    currency: campaign.currency,
    startsAt: campaign.startsAt,
    endsAt: campaign.endsAt,
    createdAt: campaign.createdAt,
    updatedAt: campaign.updatedAt,
    targetCount: campaign.targetCount,
    approvedTargets: campaign.approvedTargets,
    organization: campaign.organization,
    owner: campaign.owner,
  };
}
