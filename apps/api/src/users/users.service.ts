import { Injectable, NotFoundException } from '@nestjs/common';
import { slugifyText } from '../common/utils/slugify';
import { PrismaService } from '../database/prisma.service';
import { UpsertCreatorProfileDto } from './dto/upsert-creator-profile.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        creatorProfile: true,
        memberships: {
          include: {
            organization: {
              select: {
                id: true,
                name: true,
                slug: true,
                type: true,
              },
            },
          },
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Authenticated user no longer exists.');
    }

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      status: user.status,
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
      organizations: user.memberships.map((membership) => ({
        membershipId: membership.id,
        role: membership.role,
        isDefault: membership.isDefault,
        organization: membership.organization,
      })),
    };
  }

  async upsertCreatorProfile(userId: string, input: UpsertCreatorProfileDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException('Authenticated user no longer exists.');
    }

    const profile = await this.prisma.creatorProfile.upsert({
      where: { userId },
      create: {
        userId,
        handle: input.handle ? slugifyText(input.handle) : undefined,
        bio: input.bio?.trim() || undefined,
        niches: normalizeNiches(input.niches),
        responseTimeHours: input.responseTimeHours,
      },
      update: {
        handle: input.handle ? slugifyText(input.handle) : undefined,
        bio: input.bio?.trim() || undefined,
        niches: normalizeNiches(input.niches),
        responseTimeHours: input.responseTimeHours,
      },
    });

    return {
      id: profile.id,
      handle: profile.handle,
      bio: profile.bio,
      niches: profile.niches,
      verificationStatus: profile.verificationStatus,
      responseTimeHours: profile.responseTimeHours,
      averageEngagement: profile.averageEngagement?.toNumber() ?? null,
    };
  }
}

function normalizeNiches(niches: string[] | undefined) {
  return [
    ...new Set((niches ?? []).map((niche) => niche.trim()).filter(Boolean)),
  ];
}
