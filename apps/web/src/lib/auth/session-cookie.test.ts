import { NextResponse } from "next/server";
import { beforeEach, vi } from "vitest";
import { applySessionCookie, clearSessionCookie } from "./session-cookie";

describe("session-cookie helpers", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  it("sets the Veltrix session cookie with secure defaults", () => {
    vi.stubEnv("NODE_ENV", "test");
    const response = NextResponse.json({ ok: true });
    const expiresAt = new Date("2026-05-19T08:00:00.000Z");

    applySessionCookie(
      response,
      "opaque-session",
      expiresAt,
    );

    const cookie = response.cookies.get("veltrix_ads_session");

    expect(cookie?.value).toBe("opaque-session");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("lax");
    expect(cookie?.secure).toBe(true);
    expect(cookie?.path).toBe("/");
    expect(cookie?.expires?.toISOString()).toBe(expiresAt.toISOString());
  });

  it("clears the Veltrix session cookie", () => {
    vi.stubEnv("NODE_ENV", "test");
    const response = NextResponse.json({ ok: true });

    clearSessionCookie(response);

    const cookie = response.cookies.get("veltrix_ads_session");

    expect(cookie?.value).toBe("");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("lax");
    expect(cookie?.secure).toBe(true);
    expect(cookie?.path).toBe("/");
    expect(cookie?.expires?.toISOString()).toBe(new Date(0).toISOString());
  });
});
