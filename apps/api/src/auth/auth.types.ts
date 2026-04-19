import { MembershipStatus, Prisma } from '@prisma/client';

export const userAccessInclude = Prisma.validator<Prisma.UserInclude>()({
  creatorProfile: true,
  memberships: {
    where: {
      status: MembershipStatus.ACTIVE,
    },
    include: {
      organization: true,
    },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  },
});

export type UserWithAccess = Prisma.UserGetPayload<{
  include: typeof userAccessInclude;
}>;

export function toAccessContext(user: UserWithAccess) {
  const organizations = user.memberships.map((membership) => ({
    membershipId: membership.id,
    role: membership.role,
    status: membership.status,
    isDefault: membership.isDefault,
    organization: {
      id: membership.organization.id,
      name: membership.organization.name,
      slug: membership.organization.slug,
      type: membership.organization.type,
      billingEmail: membership.organization.billingEmail,
      description: membership.organization.description,
      externalPortalOrgId: membership.organization.externalPortalOrgId,
    },
  }));

  const activeOrganization =
    organizations.find((membership) => membership.isDefault) ??
    organizations[0] ??
    null;

  return {
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    creatorProfile: user.creatorProfile
      ? {
          id: user.creatorProfile.id,
          handle: user.creatorProfile.handle,
          bio: user.creatorProfile.bio,
          niches: user.creatorProfile.niches,
          verificationStatus: user.creatorProfile.verificationStatus,
          responseTimeHours: user.creatorProfile.responseTimeHours,
          averageEngagement:
            user.creatorProfile.averageEngagement?.toNumber() ?? null,
        }
      : null,
    activeOrganization,
    organizations,
  };
}

export type AccessContext = ReturnType<typeof toAccessContext>;

export type SessionEnvelope = {
  access: AccessContext;
  session: {
    token: string;
    expiresAt: Date;
  };
};
