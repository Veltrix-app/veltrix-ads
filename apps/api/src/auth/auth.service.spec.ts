import {
  MembershipRole,
  MembershipStatus,
  OrganizationType,
  UserRole,
  UserStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';
import type { UserWithAccess } from './auth.types';

type ExistingUserRecord = {
  id: string;
  email: string;
};

type UserCreateArgs = {
  data: {
    email: string;
    displayName?: string;
    passwordHash: string;
    passwordUpdatedAt: Date;
    lastLoginAt: Date;
  };
};

type UserFindUniqueArgs = {
  where: {
    email?: string;
    id?: string;
  };
  include?: object;
};

type UserUpdateArgs = {
  where: { id: string };
  data: { lastLoginAt: Date };
};

type UserFindUniqueOrThrowArgs = {
  where: { id: string };
  include: object;
};

type AuthSessionCreateArgs = {
  data: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  };
};

type AuthSessionFindFirstArgs = {
  where: {
    tokenHash: string;
    revokedAt: null;
    expiresAt: { gt: Date };
  };
  include: {
    user: {
      include: object;
    };
  };
};

type AuthSessionUpdateArgs = {
  where: { id: string };
  data: { lastSeenAt: Date };
};

type AuthSessionUpdateManyArgs = {
  where: {
    tokenHash: string;
    revokedAt: null;
  };
  data: { revokedAt: Date };
};

type TransactionMock = {
  user: {
    create: jest.MockedFunction<
      (args: UserCreateArgs) => Promise<{ id: string }>
    >;
    findUniqueOrThrow: jest.MockedFunction<
      (args: UserFindUniqueOrThrowArgs) => Promise<UserWithAccess>
    >;
  };
  authSession: {
    create: jest.MockedFunction<
      (args: AuthSessionCreateArgs) => Promise<{ id: string }>
    >;
  };
};

type PrismaMock = {
  user: {
    findFirst: jest.MockedFunction<
      (
        args: UserFindUniqueArgs,
      ) => Promise<UserWithAccess | ExistingUserRecord | null>
    >;
    findUnique: jest.MockedFunction<
      (
        args: UserFindUniqueArgs,
      ) => Promise<UserWithAccess | ExistingUserRecord | null>
    >;
    update: jest.MockedFunction<
      (args: UserUpdateArgs) => Promise<{ id: string }>
    >;
  };
  authSession: {
    findFirst: jest.MockedFunction<
      (
        args: AuthSessionFindFirstArgs,
      ) => Promise<{ id: string; user: UserWithAccess } | null>
    >;
    update: jest.MockedFunction<
      (args: AuthSessionUpdateArgs) => Promise<{ id: string }>
    >;
    updateMany: jest.MockedFunction<
      (args: AuthSessionUpdateManyArgs) => Promise<{ count: number }>
    >;
  };
  transaction: TransactionMock;
  $transaction: jest.MockedFunction<
    (callback: (tx: TransactionMock) => Promise<unknown>) => Promise<unknown>
  >;
};

jest.mock('argon2', () => ({
  hash: jest.fn(),
  verify: jest.fn(),
}));

describe('AuthService password auth', () => {
  const hashMock = jest.mocked(argon2.hash);
  const verifyMock = jest.mocked(argon2.verify);
  const originalNodeEnv = process.env.NODE_ENV;
  const originalDevAuth = process.env.VELTRIX_ENABLE_DEV_AUTH;

  const founderAccessUser = createAccessUser({
    email: 'founder@veltrix.io',
    displayName: 'Founder',
  });

  const sessionUser = createAccessUser({
    id: 'user-session',
    email: 'session@veltrix.io',
    displayName: 'Session User',
  });

  let prisma: PrismaMock;
  let service: AuthService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new AuthService(prisma as never);
    process.env.NODE_ENV = 'test';
    process.env.VELTRIX_ENABLE_DEV_AUTH = 'true';

    hashMock.mockReset();
    verifyMock.mockReset();

    hashMock.mockResolvedValue('hashed-password');
    verifyMock.mockResolvedValue(true);
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    process.env.VELTRIX_ENABLE_DEV_AUTH = originalDevAuth;
  });

  it('registers a user and returns an opaque session token', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);
    prisma.transaction.user.create.mockResolvedValueOnce({
      id: founderAccessUser.id,
    });
    prisma.transaction.authSession.create.mockResolvedValueOnce({
      id: 'auth-session-1',
    });
    prisma.transaction.user.findUniqueOrThrow.mockResolvedValueOnce(
      founderAccessUser,
    );

    const result = await service.register({
      email: 'Founder@Veltrix.io',
      password: 'supersecret',
      displayName: 'Founder',
    });

    expect(hashMock).toHaveBeenCalledWith('supersecret');
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'founder@veltrix.io' },
    });
    expect(prisma.transaction.user.create).toHaveBeenCalledTimes(1);
    const createCall = prisma.transaction.user.create.mock.calls[0]?.[0];
    expect(createCall).toBeDefined();
    expect(createCall?.data.email).toBe('founder@veltrix.io');
    expect(createCall?.data.displayName).toBe('Founder');
    expect(createCall?.data.passwordHash).toBe('hashed-password');
    expect(createCall?.data.passwordUpdatedAt).toBeInstanceOf(Date);
    expect(createCall?.data.lastLoginAt).toBeInstanceOf(Date);
    expect(createCall?.data.passwordUpdatedAt).toBe(
      createCall?.data.lastLoginAt,
    );
    expect(result.session.token).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    expect(result.access.user.email).toBe('founder@veltrix.io');
  });

  it('rejects duplicate registration', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'existing-user',
      email: 'founder@veltrix.io',
    });

    await expect(
      service.register({
        email: 'founder@veltrix.io',
        password: 'supersecret',
      }),
    ).rejects.toMatchObject({
      message: 'An account with this email already exists.',
    });
  });

  it('translates a duplicate-registration race into the expected conflict error', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);
    prisma.transaction.user.create.mockRejectedValueOnce(
      createUniqueConstraintError(['email']),
    );

    await expect(
      service.register({
        email: 'founder@veltrix.io',
        password: 'supersecret',
      }),
    ).rejects.toMatchObject({
      message: 'An account with this email already exists.',
    });
  });

  it('logs in an existing user and returns a fresh session envelope', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      ...founderAccessUser,
      passwordHash: 'stored-hash',
    });
    prisma.user.update.mockResolvedValueOnce({
      id: founderAccessUser.id,
    });
    prisma.transaction.authSession.create.mockResolvedValueOnce({
      id: 'auth-session-2',
    });
    prisma.transaction.user.findUniqueOrThrow.mockResolvedValueOnce(
      founderAccessUser,
    );

    const result = await service.login({
      email: 'Founder@Veltrix.io',
      password: 'supersecret',
    });

    expect(verifyMock).toHaveBeenCalledWith('stored-hash', 'supersecret');
    const updateUserCall = prisma.user.update.mock.calls[0]?.[0];
    expect(updateUserCall).toBeDefined();
    expect(updateUserCall?.where.id).toBe(founderAccessUser.id);
    expect(updateUserCall?.data.lastLoginAt).toBeInstanceOf(Date);
    expect(result.session.token).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    expect(result.access.user.email).toBe('founder@veltrix.io');
  });

  it('rejects login when the password is wrong', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      ...founderAccessUser,
      passwordHash: 'stored-hash',
    });
    verifyMock.mockResolvedValueOnce(false);

    await expect(
      service.login({
        email: 'founder@veltrix.io',
        password: 'wrongpass',
      }),
    ).rejects.toMatchObject({
      message: 'Invalid email or password.',
    });
  });

  it('rejects login when the user does not exist', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.login({
        email: 'founder@veltrix.io',
        password: 'supersecret',
      }),
    ).rejects.toMatchObject({
      message: 'Invalid email or password.',
    });
  });

  it('rejects login when the user has no password hash', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      ...founderAccessUser,
      passwordHash: null,
    });

    await expect(
      service.login({
        email: 'founder@veltrix.io',
        password: 'supersecret',
      }),
    ).rejects.toMatchObject({
      message: 'Invalid email or password.',
    });
  });

  it.each([UserStatus.INVITED, UserStatus.SUSPENDED])(
    'rejects login when the user status is %s',
    async (status) => {
      prisma.user.findUnique.mockResolvedValueOnce({
        ...founderAccessUser,
        passwordHash: 'stored-hash',
        status,
      });

      await expect(
        service.login({
          email: 'founder@veltrix.io',
          password: 'supersecret',
        }),
      ).rejects.toMatchObject({
        message: 'Invalid email or password.',
      });

      expect(verifyMock).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
    },
  );

  it('looks up access from an active session token', async () => {
    prisma.authSession.findFirst.mockResolvedValueOnce({
      id: 'auth-session-3',
      user: sessionUser,
    });
    prisma.authSession.update.mockResolvedValueOnce({
      id: 'auth-session-3',
    });

    const result = await service.getSessionAccess('session-token');

    const findFirstCall = prisma.authSession.findFirst.mock.calls[0]?.[0];
    expect(findFirstCall).toBeDefined();
    expect(findFirstCall?.where.tokenHash).toEqual(expect.any(String));
    expect(findFirstCall?.where.revokedAt).toBeNull();
    expect(findFirstCall?.where.expiresAt.gt).toBeInstanceOf(Date);
    expect(findFirstCall?.include.user.include).toBeDefined();

    const updateSessionCall = prisma.authSession.update.mock.calls[0]?.[0];
    expect(updateSessionCall).toBeDefined();
    expect(updateSessionCall?.where.id).toBe('auth-session-3');
    expect(updateSessionCall?.data.lastSeenAt).toBeInstanceOf(Date);
    expect(result.user.email).toBe('session@veltrix.io');
  });

  it('rejects invalid or expired session tokens', async () => {
    prisma.authSession.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.getSessionAccess('missing-token'),
    ).rejects.toMatchObject({
      message: 'Session is invalid or expired.',
    });
  });

  it.each([UserStatus.INVITED, UserStatus.SUSPENDED])(
    'rejects session access when the user status is %s',
    async (status) => {
      prisma.authSession.findFirst.mockResolvedValueOnce({
        id: 'auth-session-4',
        user: createAccessUser({
          id: 'user-revoked',
          email: 'revoked@veltrix.io',
          status,
        }),
      });

      await expect(
        service.getSessionAccess('session-token'),
      ).rejects.toMatchObject({
        message: 'Session is invalid or expired.',
      });

      expect(prisma.authSession.update).not.toHaveBeenCalled();
    },
  );

  it('revokes an active session on logout', async () => {
    prisma.authSession.updateMany.mockResolvedValueOnce({ count: 1 });

    await service.logout('session-token');

    const revokeCall = prisma.authSession.updateMany.mock.calls[0]?.[0];
    expect(revokeCall).toBeDefined();
    expect(revokeCall?.where.tokenHash).toEqual(expect.any(String));
    expect(revokeCall?.where.revokedAt).toBeNull();
    expect(revokeCall?.data.revokedAt).toBeInstanceOf(Date);
  });

  it('rejects development header auth in production', async () => {
    process.env.NODE_ENV = 'production';

    await expect(
      service.authenticateFromHeaders({
        'x-veltrix-user-email': 'founder@veltrix.io',
      }),
    ).rejects.toMatchObject({
      message: 'Development auth fallback is disabled in this environment.',
    });

    expect(prisma.user.findFirst).not.toHaveBeenCalled();
  });

  it('rejects bootstrap access when development auth fallback is disabled', async () => {
    process.env.VELTRIX_ENABLE_DEV_AUTH = 'false';

    await expect(
      service.bootstrapAccess({
        email: 'founder@veltrix.io',
        organizationName: 'Veltrix Labs',
        organizationType: OrganizationType.AGENCY,
      }),
    ).rejects.toMatchObject({
      message: 'Development auth fallback is disabled in this environment.',
    });

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([UserStatus.INVITED, UserStatus.SUSPENDED])(
    'rejects development header auth when the user status is %s',
    async (status) => {
      prisma.user.findFirst.mockResolvedValueOnce(
        createAccessUser({
          id: 'user-header',
          email: 'header@veltrix.io',
          status,
        }),
      );

      await expect(
        service.authenticateFromHeaders({
          'x-veltrix-user-email': 'header@veltrix.io',
        }),
      ).rejects.toMatchObject({
        message:
          'No Veltrix Ads user matches the provided development auth header. Bootstrap one with POST /auth/bootstrap first.',
      });
    },
  );
});

function createPrismaMock(): PrismaMock {
  const transaction: TransactionMock = {
    user: {
      create: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    authSession: {
      create: jest.fn(),
    },
  };

  return {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    authSession: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    transaction,
    $transaction: jest.fn((callback) => callback(transaction)),
  };
}

function createAccessUser(
  overrides: Partial<UserWithAccess> = {},
): UserWithAccess {
  const now = new Date('2026-04-19T08:00:00.000Z');

  return {
    id: 'user-founder',
    email: 'founder@veltrix.io',
    displayName: 'Founder',
    passwordHash: null,
    externalAuthId: null,
    passwordUpdatedAt: now,
    lastLoginAt: now,
    role: UserRole.PLATFORM_USER,
    status: UserStatus.ACTIVE,
    createdAt: now,
    updatedAt: now,
    creatorProfile: null,
    memberships: [
      {
        id: 'membership-1',
        role: MembershipRole.OWNER,
        status: MembershipStatus.ACTIVE,
        isDefault: true,
        createdAt: now,
        updatedAt: now,
        userId: 'user-founder',
        organizationId: 'org-1',
        organization: {
          id: 'org-1',
          name: 'Veltrix',
          slug: 'veltrix',
          type: OrganizationType.ADVERTISER,
          billingEmail: 'billing@veltrix.io',
          description: 'Veltrix org',
          externalPortalOrgId: null,
          createdAt: now,
          updatedAt: now,
        },
      },
    ],
    authSessions: [],
    ownedCampaigns: [],
    submissions: [],
    openedDisputes: [],
    resolvedDisputes: [],
    financeEvents: [],
    ...overrides,
  };
}

function createUniqueConstraintError(target: string[]) {
  return {
    code: 'P2002',
    meta: { target },
  };
}
