import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getCampaign,
  getDashboardData,
  getOperationsOverview,
} from "./veltrix-data";

const sessionHeaders = {
  "x-veltrix-session-token": "session-token",
} as const;

const accessResponse = {
  user: {
    id: "user-1",
    email: "founder@veltrix.io",
    displayName: "Founder",
    role: "PLATFORM_USER",
    status: "ACTIVE",
  },
  creatorProfile: null,
  activeOrganization: {
    membershipId: "membership-1",
    role: "OWNER",
    isDefault: true,
    organization: {
      id: "org-1",
      name: "Veltrix Labs",
      slug: "veltrix-labs",
      type: "AGENCY",
      billingEmail: "billing@veltrix.io",
      description: "Veltrix workspace",
      externalPortalOrgId: null,
    },
  },
  organizations: [
    {
      membershipId: "membership-1",
      role: "OWNER",
      isDefault: true,
      organization: {
        id: "org-1",
        name: "Veltrix Labs",
        slug: "veltrix-labs",
        type: "AGENCY",
        billingEmail: "billing@veltrix.io",
        description: "Veltrix workspace",
        externalPortalOrgId: null,
      },
    },
  ],
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("veltrix-data protected loaders", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps protected dashboard loaders empty instead of falling back to seeded workspace data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);

        if (url.endsWith("/marketplace/listings?limit=6")) {
          return Promise.resolve(jsonResponse({ count: 0, items: [] }));
        }

        if (url.endsWith("/auth/session")) {
          return Promise.resolve(jsonResponse(accessResponse));
        }

        if (url.includes("/marketplace/organizations/veltrix-labs/listings")) {
          return Promise.resolve(jsonResponse({ message: "down" }, 503));
        }

        if (url.endsWith("/campaigns")) {
          return Promise.resolve(jsonResponse({ message: "down" }, 503));
        }

        return Promise.reject(new Error(`Unexpected request: ${url}`));
      }) as typeof fetch,
    );

    const data = await getDashboardData(sessionHeaders);

    expect(data.workspace.mode).toBe("live");
    expect(data.workspace.organizationName).toBe("Veltrix Labs");
    expect(data.workspace.listings).toEqual([]);
    expect(data.workspace.summary.total).toBe(0);
    expect(data.workspace.note).toContain("unavailable");
    expect(data.campaigns.mode).toBe("live");
    expect(data.campaigns.items).toEqual([]);
    expect(data.campaigns.summary.total).toBe(0);
    expect(data.campaigns.note).toContain("unavailable");
  });

  it("returns protected empty states when signed-in access cannot be resolved", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);

        if (url.endsWith("/marketplace/listings?limit=6")) {
          return Promise.resolve(jsonResponse({ count: 0, items: [] }));
        }

        if (url.endsWith("/auth/session")) {
          return Promise.resolve(jsonResponse({ message: "unavailable" }, 503));
        }

        return Promise.reject(new Error(`Unexpected request: ${url}`));
      }) as typeof fetch,
    );

    const data = await getDashboardData(sessionHeaders);

    expect(data.workspace.mode).toBe("live");
    expect(data.workspace.organizationName).toBe("Workspace setup required");
    expect(data.workspace.listings).toEqual([]);
    expect(data.workspace.note).toContain("could not be resolved");
    expect(data.campaigns.items).toEqual([]);
  });

  it("keeps protected ops overview empty instead of showing seeded queues", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);

        if (url.endsWith("/auth/session")) {
          return Promise.resolve(jsonResponse(accessResponse));
        }

        if (url.endsWith("/ops/overview")) {
          return Promise.resolve(jsonResponse({ message: "down" }, 503));
        }

        return Promise.reject(new Error(`Unexpected request: ${url}`));
      }) as typeof fetch,
    );

    const overview = await getOperationsOverview(sessionHeaders);

    expect(overview.mode).toBe("live");
    expect(overview.organization.name).toBe("Veltrix Labs");
    expect(overview.queues.disputes).toEqual([]);
    expect(overview.queues.payoutReady).toEqual([]);
    expect(overview.summary.openDisputes).toBe(0);
    expect(overview.note).toContain("unavailable");
  });

  it("does not fall back to seeded campaign detail for protected requests", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(jsonResponse({ message: "down" }, 503))) as typeof fetch,
    );

    await expect(
      getCampaign("veltrix-genesis-week", sessionHeaders),
    ).resolves.toBeNull();
  });
});
