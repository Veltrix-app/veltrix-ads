import { beforeEach, describe, expect, it, vi } from "vitest";

const { getServerSessionAuthHeadersMock } = vi.hoisted(() => ({
  getServerSessionAuthHeadersMock: vi.fn(),
}));

vi.mock("@/lib/auth/server-auth", () => ({
  getServerSessionAuthHeaders: getServerSessionAuthHeadersMock,
}));

import { forwardOpsMutation } from "./proxy";

describe("forwardOpsMutation", () => {
  beforeEach(() => {
    getServerSessionAuthHeadersMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("returns 401 when no real session token is available", async () => {
    getServerSessionAuthHeadersMock.mockResolvedValue(null);

    const request = new Request("http://localhost:3000/api/ops/disputes/dispute-1", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ action: "INVESTIGATE" }),
    });

    const response = await forwardOpsMutation(request, {
      path: "/ops/disputes/dispute-1",
      method: "PATCH",
      missingConfigMessage: "unused",
      unavailableMessage: "Ops service unavailable.",
      fallbackErrorMessage: "Unable to update dispute.",
    });

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      message: "Sign in to continue.",
    });
  });

  it("forwards the mutation with the real session token header", async () => {
    getServerSessionAuthHeadersMock.mockResolvedValue({
      "x-veltrix-session-token": "session-123",
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ ok: true }),
    });

    vi.stubGlobal("fetch", fetchMock);

    const request = new Request("http://localhost:3000/api/ops/disputes/dispute-1", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ action: "INVESTIGATE" }),
    });

    const response = await forwardOpsMutation(request, {
      path: "/ops/disputes/dispute-1",
      method: "PATCH",
      missingConfigMessage: "unused",
      unavailableMessage: "Ops service unavailable.",
      fallbackErrorMessage: "Unable to update dispute.",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:4001/ops/disputes/dispute-1",
      {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-veltrix-session-token": "session-123",
        },
        body: JSON.stringify({ action: "INVESTIGATE" }),
        cache: "no-store",
      },
    );
    expect(response.status).toBe(200);
  });
});
