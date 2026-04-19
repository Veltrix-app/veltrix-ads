import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  getMarketplaceListingMock,
  getOptionalSessionMock,
} = vi.hoisted(() => ({
  getMarketplaceListingMock: vi.fn(),
  getOptionalSessionMock: vi.fn(),
}));

vi.mock("@/lib/auth/server-auth", () => ({
  getOptionalSession: getOptionalSessionMock,
}));

vi.mock("@/lib/veltrix-data", () => ({
  formatCurrency: (value: number, currency = "USD") => `${currency} ${value}`,
  formatListingType: (value: string) => value,
  getMarketplaceListing: getMarketplaceListingMock,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import ListingDetailPage from "./page";

const listing = {
  id: "listing-1",
  slug: "launch-pack",
  title: "Launch Pack",
  summary: "Operator-ready package.",
  type: "SOCIAL_POST",
  status: "PUBLISHED",
  basePrice: 1200,
  currency: "USD",
  packageCount: 1,
  updatedAt: "2026-04-19T09:00:00.000Z",
  creatorAttached: false,
  organization: {
    id: "org-1",
    name: "Veltrix Labs",
    slug: "veltrix-labs",
    type: "AGENCY",
  },
  creator: null,
  packages: [
    {
      id: "pkg-1",
      name: "Thread Pack",
      description: "One launch thread.",
      deliverables: ["1 thread"],
      turnaroundDays: 2,
      price: 1200,
      currency: "USD",
      status: "ACTIVE",
    },
  ],
};

describe("ListingDetailPage", () => {
  beforeEach(() => {
    getMarketplaceListingMock.mockReset();
    getOptionalSessionMock.mockReset();

    getMarketplaceListingMock.mockResolvedValue(listing);
  });

  it("sends signed-out users to login when the session helper treats a stale cookie as signed out", async () => {
    getOptionalSessionMock.mockResolvedValue(null);

    render(
      await ListingDetailPage({
        params: Promise.resolve({ slug: "launch-pack" }),
      }),
    );

    expect(getOptionalSessionMock).toHaveBeenCalled();
    expect(
      screen.getByRole("link", { name: "Back to login" }),
    ).toHaveAttribute("href", "/login");
  });

  it("sends signed-in users back to the workspace when a real session exists", async () => {
    getOptionalSessionMock.mockResolvedValue({ userId: "user-1" });

    render(
      await ListingDetailPage({
        params: Promise.resolve({ slug: "launch-pack" }),
      }),
    );

    expect(getOptionalSessionMock).toHaveBeenCalled();
    expect(
      screen.getByRole("link", { name: "Back to workspace" }),
    ).toHaveAttribute("href", "/");
  });
});
