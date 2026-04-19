import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MembershipRole,
  MembershipStatus,
  Prisma,
  type OrganizationType,
} from '@prisma/client';
import { slugifyText } from '../common/utils/slugify';
import { PrismaService } from '../database/prisma.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(userId: string) {
    const memberships = await this.prisma.organizationMembership.findMany({
      where: {
        userId,
        status: MembershipStatus.ACTIVE,
      },
      include: {
        organization: {
          include: {
            _count: {
              select: {
                memberships: true,
                listings: true,
              },
            },
          },
        },
      },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });

    return memberships.map((membership) => ({
      membershipId: membership.id,
      role: membership.role,
      isDefault: membership.isDefault,
      organization: {
        id: membership.organization.id,
        name: membership.organization.name,
        slug: membership.organization.slug,
        type: membership.organization.type,
        billingEmail: membership.organization.billingEmail,
        description: membership.organization.description,
        memberCount: membership.organization._count.memberships,
        listingCount: membership.organization._count.listings,
      },
    }));
  }

  async findBySlugForUser(userId: string, slug: string) {
    const membership = await this.prisma.organizationMembership.findFirst({
      where: {
        userId,
        status: MembershipStatus.ACTIVE,
        organization: {
          slug,
        },
      },
      include: {
        organization: {
          include: {
            memberships: {
              where: { status: MembershipStatus.ACTIVE },
              include: {
                user: {
                  select: {
                    id: true,
                    email: true,
                    displayName: true,
                  },
                },
              },
              orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
            },
            _count: {
              select: {
                listings: true,
              },
            },
          },
        },
      },
    });

    if (!membership) {
      throw new NotFoundException(
        `No organization access found for slug "${slug}".`,
      );
    }

    return {
      membershipId: membership.id,
      role: membership.role,
      isDefault: membership.isDefault,
      organization: {
        id: membership.organization.id,
        name: membership.organization.name,
        slug: membership.organization.slug,
        type: membership.organization.type,
        billingEmail: membership.organization.billingEmail,
        description: membership.organization.description,
        listingCount: membership.organization._count.listings,
        members: membership.organization.memberships.map((member) => ({
          membershipId: member.id,
          role: member.role,
          isDefault: member.isDefault,
          user: member.user,
        })),
      },
    };
  }

  async createForUser(userId: string, input: CreateOrganizationDto) {
    return this.prisma.$transaction(async (tx) => {
      const organization = await createOwnedOrganization(tx, {
        userId,
        name: input.name,
        type: input.type,
        slug: input.slug,
        description: input.description,
        billingEmail: input.billingEmail,
      });

      const membership = await tx.organizationMembership.findUniqueOrThrow({
        where: {
          userId_organizationId: {
            userId,
            organizationId: organization.id,
          },
        },
        include: {
          organization: true,
        },
      });

      return {
        membershipId: membership.id,
        role: membership.role,
        isDefault: membership.isDefault,
        organization: membership.organization,
      };
    });
  }
}

export async function createOwnedOrganization(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    name: string;
    type: OrganizationType;
    slug?: string;
    description?: string;
    billingEmail?: string;
  },
) {
  const baseSlug = slugifyText(input.slug ?? input.name);
  const slug = input.slug
    ? await ensureRequestedSlugAvailable(tx, baseSlug)
    : await buildUniqueOrganizationSlug(tx, baseSlug);

  const activeMembershipCount = await tx.organizationMembership.count({
    where: {
      userId: input.userId,
      status: MembershipStatus.ACTIVE,
    },
  });

  const organization = await tx.organization.create({
    data: {
      name: input.name.trim(),
      slug,
      type: input.type,
      description: input.description?.trim() || undefined,
      billingEmail: input.billingEmail?.trim().toLowerCase(),
    },
  });

  await tx.organizationMembership.create({
    data: {
      userId: input.userId,
      organizationId: organization.id,
      role: MembershipRole.OWNER,
      status: MembershipStatus.ACTIVE,
      isDefault: activeMembershipCount === 0,
    },
  });

  return organization;
}

async function ensureRequestedSlugAvailable(
  tx: Prisma.TransactionClient,
  slug: string,
) {
  const existing = await tx.organization.findUnique({
    where: { slug },
  });

  if (existing) {
    throw new ConflictException(
      `Organization slug "${slug}" is already taken.`,
    );
  }

  return slug;
}

async function buildUniqueOrganizationSlug(
  tx: Prisma.TransactionClient,
  baseSlug: string,
) {
  for (let suffix = 0; suffix < 50; suffix += 1) {
    const candidate = suffix === 0 ? baseSlug : `${baseSlug}-${suffix + 1}`;
    const existing = await tx.organization.findUnique({
      where: { slug: candidate },
    });

    if (!existing) {
      return candidate;
    }
  }

  throw new ConflictException(
    'Unable to allocate a unique organization slug. Please provide one explicitly.',
  );
}
