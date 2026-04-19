import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("sets the session cookie and returns access data on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue({
          access: { userId: "user-1" },
          session: {
            token: "session-123",
            expiresAt: "2026-05-19T08:00:00.000Z",
          },
        }),
      }),
    );

    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ email: "demo@veltrix.io", password: "secret" }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ userId: "user-1" });
    expect(response.cookies.get("veltrix_ads_session")?.value).toBe("session-123");
    expect(response.cookies.get("veltrix_ads_session")?.expires?.toISOString()).toBe(
      "2026-05-19T08:00:00.000Z",
    );
  });

  it("passes through upstream non-ok responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: vi.fn().mockResolvedValue({ message: "Invalid email or password." }),
      }),
    );

    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ email: "demo@veltrix.io", password: "wrong" }),
    });

    const response = await POST(request);

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      message: "Invalid email or password.",
    });
    expect(response.cookies.get("veltrix_ads_session")).toBeUndefined();
  });

  it("returns 502 when the upstream success payload is invalid", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue({
          access: { userId: "user-1" },
        }),
      }),
    );

    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ email: "demo@veltrix.io", password: "secret" }),
    });

    const response = await POST(request);

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      message: "The auth service returned an invalid login response.",
    });
  });
});
