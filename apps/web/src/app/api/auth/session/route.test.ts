import { beforeEach, describe, expect, it, vi } from "vitest";

const { getServerAuthHeadersMock } = vi.hoisted(() => ({
  getServerAuthHeadersMock: vi.fn(),
}));

vi.mock("@/lib/auth/server-auth", () => ({
  getServerAuthHeaders: getServerAuthHeadersMock,
}));

import { GET } from "./route";

describe("GET /api/auth/session", () => {
  beforeEach(() => {
    getServerAuthHeadersMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("returns 401 when no auth headers can be resolved", async () => {
    getServerAuthHeadersMock.mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      message: "Not authenticated.",
    });
  });

  it("proxies the upstream session response when auth headers are available", async () => {
    getServerAuthHeadersMock.mockResolvedValue({
      "x-veltrix-session-token": "session-123",
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ userId: "user-1" }),
    });

    vi.stubGlobal("fetch", fetchMock);

    const response = await GET();

    expect(fetchMock).toHaveBeenCalledWith("http://localhost:4001/auth/session", {
      cache: "no-store",
      headers: {
        "x-veltrix-session-token": "session-123",
      },
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ userId: "user-1" });
  });
});
