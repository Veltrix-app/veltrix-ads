import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ListingStatus, PackageStatus, Prisma } from '@prisma/client';
import type { AccessContext } from '../auth/auth.types';
import { slugifyText } from '../common/utils/slugify';
import { PrismaService } from '../database/prisma.service';
import { CreateListingDto } from './dto/create-listing.dto';
import { ListMarketplaceListingsDto } from './dto/list-marketplace-listings.dto';
import { ListOrganizationListingsDto } from './dto/list-organization-listings.dto';

const publicListingInclude = Prisma.validator<Prisma.ListingInclude>()({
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
      id: true,
      handle: true,
      bio: true,
      niches: true,
      verificationStatus: true,
      responseTimeHours: true,
      averageEngagement: true,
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

type ListingWithRelations = Prisma.ListingGetPayload<{
  include: typeof publicListingInclude;
}>;

@Injectable()
export class MarketplaceService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublicListings(query: ListMarketplaceListingsDto) {
    const where: Prisma.ListingWhereInput = {
      status: ListingStatus.PUBLISHED,
    };

    if (query.type) {
      where.type = query.type;
    }

    if (query.organizationSlug) {
      where.organization = {
        slug: query.organizationSlug,
      };
    }

    if (query.creatorHandle) {
      where.creatorProfile = {
        handle: query.creatorHandle,
      };
    }

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { summary: { contains: query.search, mode: 'insensitive' } },
        {
          organization: {
            name: { contains: query.search, mode: 'insensitive' },
          },
        },
      ];
    }

    const listings = await this.prisma.listing.findMany({
      where,
      include: publicListingInclude,
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      take: query.limit ?? 12,
    });

    return {
      filters: {
        type: query.type ?? null,
        search: query.search ?? null,
        organizationSlug: query.organizationSlug ?? null,
        creatorHandle: query.creatorHandle ?? null,
      },
      count: listings.length,
      items: listings.map((listing) => this.mapListingDetail(listing)),
    };
  }

  async getListingBySlug(slug: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { slug },
      include: publicListingInclude,
    });

    if (!listing || listing.status !== ListingStatus.PUBLISHED) {
      throw new NotFoundException(
        `No published listing found for slug "${slug}".`,
      );
    }

    return this.mapListingDetail(listing);
  }

  async listOrganizationListings(
    viewer: AccessContext,
    organizationSlug: string,
    query: ListOrganizationListingsDto,
  ) {
    const membership = viewer.organizations.find(
      (item) => item.organization.slug === organizationSlug,
    );

    if (!membership) {
      throw new ForbiddenException(
        `You do not have access to organization "${organizationSlug}".`,
      );
    }

    const listings = await this.prisma.listing.findMany({
      where: {
        organization: {
          slug: organizationSlug,
        },
        ...(query.status ? { status: query.status } : {}),
      },
      include: publicListingInclude,
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      organization: membership.organization,
      viewerRole: membership.role,
      summary: {
        total: listings.length,
        published: listings.filter(
          (listing) => listing.status === ListingStatus.PUBLISHED,
        ).length,
        draft: listings.filter(
          (listing) => listing.status === ListingStatus.DRAFT,
        ).length,
        paused: listings.filter(
          (listing) => listing.status === ListingStatus.PAUSED,
        ).length,
      },
      items: listings.map((listing) => this.mapListingSummary(listing)),
    };
  }

  async createListing(viewer: AccessContext, input: CreateListingDto) {
    const membership =
      (input.organizationSlug
        ? viewer.organizations.find(
            (item) => item.organization.slug === input.organizationSlug,
          )
        : viewer.activeOrganization) ?? null;

    if (!membership) {
      throw new ForbiddenException(
        'No active organization available for publishing this listing.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const slug = await this.buildUniqueListingSlug(
        tx,
        slugifyText(input.title),
      );

      const listing = await tx.listing.create({
        data: {
          organizationId: membership.organization.id,
          creatorProfileId: viewer.creatorProfile?.id ?? undefined,
          title: input.title.trim(),
          slug,
          summary: input.summary.trim(),
          type: input.type,
          status: input.status ?? ListingStatus.PUBLISHED,
          basePrice: new Prisma.Decimal(input.basePrice),
          currency: normalizeCurrency(input.currency),
          packages: {
            create: input.packages.map((pkg, index) => ({
              name: pkg.name.trim(),
              description: pkg.description.trim(),
              deliverables:
                pkg.deliverables?.map((item) => item.trim()) ?? undefined,
              turnaroundDays: pkg.turnaroundDays,
              price: new Prisma.Decimal(pkg.price),
              currency: normalizeCurrency(input.currency),
              sortOrder: index,
            })),
          },
        },
        include: publicListingInclude,
      });

      return this.mapListingDetail(listing);
    });
  }

  private mapListingSummary(listing: ListingWithRelations) {
    return {
      id: listing.id,
      slug: listing.slug,
      title: listing.title,
      summary: listing.summary,
      type: listing.type,
      status: listing.status,
      basePrice: listing.basePrice.toNumber(),
      currency: listing.currency,
      packageCount: listing.packages.length,
      updatedAt: listing.updatedAt,
      creatorAttached: Boolean(listing.creatorProfile),
    };
  }

  private mapListingDetail(listing: ListingWithRelations) {
    return {
      ...this.mapListingSummary(listing),
      organization: listing.organization,
      creator: listing.creatorProfile
        ? {
            id: listing.creatorProfile.id,
            handle: listing.creatorProfile.handle,
            displayName: listing.creatorProfile.user.displayName,
            bio: listing.creatorProfile.bio,
            niches: listing.creatorProfile.niches,
            verificationStatus: listing.creatorProfile.verificationStatus,
            responseTimeHours: listing.creatorProfile.responseTimeHours,
            averageEngagement:
              listing.creatorProfile.averageEngagement?.toNumber() ?? null,
          }
        : null,
      packages: listing.packages.map((pkg) => ({
        id: pkg.id,
        name: pkg.name,
        description: pkg.description,
        deliverables: Array.isArray(pkg.deliverables) ? pkg.deliverables : [],
        turnaroundDays: pkg.turnaroundDays,
        price: pkg.price.toNumber(),
        currency: pkg.currency,
        status: pkg.status,
      })),
    };
  }

  private async buildUniqueListingSlug(
    tx: Prisma.TransactionClient,
    baseSlug: string,
  ) {
    for (let suffix = 0; suffix < 50; suffix += 1) {
      const candidate = suffix === 0 ? baseSlug : `${baseSlug}-${suffix + 1}`;
      const existing = await tx.listing.findUnique({
        where: { slug: candidate },
      });

      if (!existing) {
        return candidate;
      }
    }

    throw new ForbiddenException(
      'Unable to allocate a unique listing slug. Please adjust the title and retry.',
    );
  }
}

function normalizeCurrency(currency: string | undefined) {
  return (currency?.trim().toUpperCase() || 'USD').slice(0, 3);
}
