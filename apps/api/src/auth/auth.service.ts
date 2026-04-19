import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import {
  MembershipRole,
  MembershipStatus,
  Prisma,
  UserStatus,
  type OrganizationType,
} from '@prisma/client';
import { IncomingHttpHeaders } from 'node:http';
import { slugifyText } from '../common/utils/slugify';
import { PrismaService } from '../database/prisma.service';
import {
  buildSessionExpiry,
  createSessionToken,
  getSingleHeader,
  hashSessionToken,
  normalizeEmail,
} from './auth-session';
import { BootstrapAccessDto } from './dto/bootstrap-access.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import {
  AccessContext,
  SessionEnvelope,
  toAccessContext,
  userAccessInclude,
} from './auth.types';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(input: RegisterDto): Promise<SessionEnvelope> {
    const email = normalizeEmail(input.email);
    const existing = await this.prisma.user.findUnique({ where: { email } });

    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await argon2.hash(input.password);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const now = new Date();
        const user = await tx.user.create({
          data: {
            email,
            displayName: input.displayName?.trim() || undefined,
            passwordHash,
            passwordUpdatedAt: now,
            lastLoginAt: now,
          },
        });

        return this.createSessionEnvelope(tx, user.id);
      });
    } catch (error) {
      if (isUniqueEmailConstraintError(error)) {
        throw new ConflictException(
          'An account with this email already exists.',
        );
      }

      throw error;
    }
  }

  async login(input: LoginDto): Promise<SessionEnvelope> {
    const email = normalizeEmail(input.email);
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: userAccessInclude,
    });

    if (!user || !user.passwordHash || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const isValid = await argon2.verify(user.passwordHash, input.password);

    if (!isValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return this.prisma.$transaction(async (tx) =>
      this.createSessionEnvelope(tx, user.id),
    );
  }

  async getSessionAccess(token: string): Promise<AccessContext> {
    const session = await this.prisma.authSession.findFirst({
      where: {
        tokenHash: hashSessionToken(token),
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: {
        user: {
          include: userAccessInclude,
        },
      },
    });

    if (!session || session.user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Session is invalid or expired.');
    }

    await this.prisma.authSession.update({
      where: { id: session.id },
      data: { lastSeenAt: new Date() },
    });

    return toAccessContext(session.user);
  }

  async logout(token: string) {
    await this.prisma.authSession.updateMany({
      where: {
        tokenHash: hashSessionToken(token),
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
  }

  async bootstrapAccess(input: BootstrapAccessDto): Promise<AccessContext> {
    assertDevelopmentAuthFallbackEnabled();

    const email = normalizeEmail(input.email);
    const displayName = input.displayName?.trim() || null;

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { email },
        create: {
          email,
          displayName: displayName ?? undefined,
        },
        update: {
          displayName: displayName ?? undefined,
        },
      });

      const organization = await this.createBootstrapOrganization(tx, {
        userId: user.id,
        organizationName: input.organizationName,
        organizationSlug: input.organizationSlug,
        organizationType: input.organizationType,
        organizationDescription: input.organizationDescription,
        billingEmail: email,
      });

      if (input.createCreatorProfile) {
        await tx.creatorProfile.upsert({
          where: { userId: user.id },
          create: {
            userId: user.id,
            handle: input.creatorHandle
              ? slugifyText(input.creatorHandle)
              : undefined,
            bio: input.creatorBio?.trim() || undefined,
            niches: normalizeNiches(input.creatorNiches),
          },
          update: {
            handle: input.creatorHandle
              ? slugifyText(input.creatorHandle)
              : undefined,
            bio: input.creatorBio?.trim() || undefined,
            niches: normalizeNiches(input.creatorNiches),
          },
        });
      }

      const accessUser = await tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: userAccessInclude,
      });

      return {
        ...toAccessContext(accessUser),
        bootstrap: {
          organizationSlug: organization.slug,
        },
      };
    });
  }

  async getCurrentAccessContext(userId: string): Promise<AccessContext> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: userAccessInclude,
    });

    if (!user) {
      throw new UnauthorizedException('Authenticated user no longer exists.');
    }

    return toAccessContext(user);
  }

  async authenticateFromHeaders(
    headers: IncomingHttpHeaders,
  ): Promise<AccessContext> {
    assertDevelopmentAuthFallbackEnabled();

    const userId = getSingleHeader(headers['x-veltrix-user-id']);
    const emailHeader = getSingleHeader(headers['x-veltrix-user-email']);
    const email = emailHeader ? normalizeEmail(emailHeader) : undefined;

    if (!userId && !email) {
      throw new UnauthorizedException(
        'Provide x-veltrix-user-id or x-veltrix-user-email to access protected Veltrix Ads endpoints during bootstrap.',
      );
    }

    const user = await this.prisma.user.findFirst({
      where: userId ? { id: userId } : { email },
      include: userAccessInclude,
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException(
        'No Veltrix Ads user matches the provided development auth header. Bootstrap one with POST /auth/bootstrap first.',
      );
    }

    return toAccessContext(user);
  }

  private async createBootstrapOrganization(
    tx: Prisma.TransactionClient,
    input: {
      userId: string;
      organizationName: string;
      organizationSlug?: string;
      organizationType: OrganizationType;
      organizationDescription?: string;
      billingEmail?: string;
    },
  ) {
    const baseSlug = slugifyText(
      input.organizationSlug ?? input.organizationName,
    );
    const existingByRequestedSlug = await tx.organization.findUnique({
      where: { slug: baseSlug },
    });

    if (input.organizationSlug && existingByRequestedSlug) {
      const membership = await tx.organizationMembership.findUnique({
        where: {
          userId_organizationId: {
            userId: input.userId,
            organizationId: existingByRequestedSlug.id,
          },
        },
      });

      if (!membership) {
        throw new ConflictException(
          `Organization slug "${baseSlug}" is already taken.`,
        );
      }

      return existingByRequestedSlug;
    }

    const slug = input.organizationSlug
      ? baseSlug
      : await this.buildUniqueOrganizationSlug(tx, baseSlug);

    const existingMembershipCount = await tx.organizationMembership.count({
      where: {
        userId: input.userId,
        status: MembershipStatus.ACTIVE,
      },
    });

    const organization = await tx.organization.create({
      data: {
        name: input.organizationName.trim(),
        slug,
        type: input.organizationType,
        description: input.organizationDescription?.trim() || undefined,
        billingEmail: input.billingEmail,
      },
    });

    await tx.organizationMembership.create({
      data: {
        userId: input.userId,
        organizationId: organization.id,
        role: MembershipRole.OWNER,
        status: MembershipStatus.ACTIVE,
        isDefault: existingMembershipCount === 0,
      },
    });

    return organization;
  }

  private async buildUniqueOrganizationSlug(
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

  private async createSessionEnvelope(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<SessionEnvelope> {
    const token = createSessionToken();
    const expiresAt = buildSessionExpiry();

    await tx.authSession.create({
      data: {
        userId,
        tokenHash: hashSessionToken(token),
        expiresAt,
      },
    });

    const accessUser = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      include: userAccessInclude,
    });

    return {
      access: toAccessContext(accessUser),
      session: {
        token,
        expiresAt,
      },
    };
  }
}

function normalizeNiches(niches: string[] | undefined) {
  return [
    ...new Set((niches ?? []).map((niche) => niche.trim()).filter(Boolean)),
  ];
}

function isUniqueEmailConstraintError(error: unknown) {
  if (!error || typeof error !== 'object' || !('code' in error)) {
    return false;
  }

  if (error.code !== 'P2002') {
    return false;
  }

  if (!('meta' in error) || !error.meta || typeof error.meta !== 'object') {
    return false;
  }

  const target = 'target' in error.meta ? error.meta.target : undefined;
  const fields = Array.isArray(target) ? target : [target];

  return fields.some(
    (field) =>
      typeof field === 'string' && field.toLowerCase().includes('email'),
  );
}

function assertDevelopmentAuthFallbackEnabled() {
  if (isDevelopmentAuthFallbackEnabled()) {
    return;
  }

  throw new UnauthorizedException(
    'Development auth fallback is disabled in this environment.',
  );
}

function isDevelopmentAuthFallbackEnabled() {
  return (
    process.env.NODE_ENV !== 'production' &&
    process.env.VELTRIX_ENABLE_DEV_AUTH === 'true'
  );
}
