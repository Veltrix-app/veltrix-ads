import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

describe("POST /api/auth/register", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("sets the session cookie and returns access data on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: vi.fn().mockResolvedValue({
          access: { userId: "user-2" },
          session: {
            token: "session-456",
            expiresAt: "2026-05-20T08:00:00.000Z",
          },
        }),
      }),
    );

    const request = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        email: "new@veltrix.io",
        password: "secret",
        displayName: "New User",
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ userId: "user-2" });
    expect(response.cookies.get("veltrix_ads_session")?.value).toBe("session-456");
    expect(response.cookies.get("veltrix_ads_session")?.expires?.toISOString()).toBe(
      "2026-05-20T08:00:00.000Z",
    );
  });

  it("passes through upstream non-ok responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: vi.fn().mockResolvedValue({
          message: "An account with this email already exists.",
        }),
      }),
    );

    const request = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        email: "new@veltrix.io",
        password: "secret",
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      message: "An account with this email already exists.",
    });
    expect(response.cookies.get("veltrix_ads_session")).toBeUndefined();
  });

  it("returns 502 when the upstream success payload is invalid", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: vi.fn().mockResolvedValue({
          session: {
            token: "session-456",
          },
        }),
      }),
    );

    const request = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        email: "new@veltrix.io",
        password: "secret",
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      message: "The auth service returned an invalid registration response.",
    });
  });
});
