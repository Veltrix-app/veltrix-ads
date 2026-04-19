import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookiesMock, redirectMock } = vi.hoisted(() => ({
  cookiesMock: vi.fn(),
  redirectMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: cookiesMock,
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

import {
  getOptionalSession,
  getServerSessionAuthHeaders,
  getServerAuthHeaders,
  requireAppSession,
} from "./server-auth";

describe("server-auth helpers", () => {
  beforeEach(() => {
    cookiesMock.mockReset();
    redirectMock.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns the session token header when the auth cookie is present", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: "session-123" }),
    });

    await expect(getServerAuthHeaders()).resolves.toEqual({
      "x-veltrix-session-token": "session-123",
    });
  });

  it("returns the session token header for protected flows when the auth cookie is present", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: "session-123" }),
    });

    await expect(getServerSessionAuthHeaders()).resolves.toEqual({
      "x-veltrix-session-token": "session-123",
    });
  });

  it("prefers the session cookie over the demo email header", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: "opaque-session" }),
    });
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VELTRIX_ADS_DEMO_USER_EMAIL", "founder@veltrix.io");

    await expect(getServerAuthHeaders()).resolves.toEqual({
      "x-veltrix-session-token": "opaque-session",
    });
  });

  it("falls back to the demo email outside production when no session cookie is set", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
    });
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VELTRIX_ENABLE_DEV_AUTH", "true");
    vi.stubEnv("VELTRIX_ADS_DEMO_USER_EMAIL", "demo@veltrix.io");

    await expect(getServerAuthHeaders()).resolves.toEqual({
      "x-veltrix-user-email": "demo@veltrix.io",
    });
  });

  it("does not fall back to the demo email when development auth fallback is disabled", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
    });
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VELTRIX_ENABLE_DEV_AUTH", "false");
    vi.stubEnv("VELTRIX_ADS_DEMO_USER_EMAIL", "demo@veltrix.io");

    await expect(getServerAuthHeaders()).resolves.toBeNull();
  });

  it("does not fall back to the demo email for protected session-token auth", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
    });
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VELTRIX_ADS_DEMO_USER_EMAIL", "demo@veltrix.io");

    await expect(getServerSessionAuthHeaders()).resolves.toBeNull();
  });

  it("does not fall back to the demo email when the session cookie key exists but is blank", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: "" }),
    });
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VELTRIX_ADS_DEMO_USER_EMAIL", "demo@veltrix.io");

    await expect(getServerAuthHeaders()).resolves.toBeNull();
  });

  it("returns null when neither a session token nor demo email is available", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
    });
    vi.stubEnv("NODE_ENV", "production");

    await expect(getServerAuthHeaders()).resolves.toBeNull();
  });

  it("loads the current session using the resolved auth headers", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: "session-123" }),
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ userId: "user-1" }),
    });

    vi.stubGlobal("fetch", fetchMock);

    await expect(getOptionalSession()).resolves.toEqual({ userId: "user-1" });
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:4001/auth/session", {
      cache: "no-store",
      headers: {
        "x-veltrix-session-token": "session-123",
      },
    });
  });

  it("does not load a session from the demo email fallback when no session cookie exists", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
    });
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VELTRIX_ADS_DEMO_USER_EMAIL", "demo@veltrix.io");
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);

    await expect(getOptionalSession()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns null when the upstream session lookup fails", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: "session-123" }),
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
      }),
    );

    await expect(getOptionalSession()).resolves.toBeNull();
  });

  it("returns null when the upstream session lookup throws", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: "session-123" }),
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("network down")),
    );

    await expect(getOptionalSession()).resolves.toBeNull();
  });

  it("returns null when the upstream success response body cannot be parsed", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: "session-123" }),
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockRejectedValue(new SyntaxError("Unexpected end of JSON input")),
      }),
    );

    await expect(getOptionalSession()).resolves.toBeNull();
  });

  it("redirects to /login when an app session is required but unavailable", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
    });
    vi.stubEnv("NODE_ENV", "production");

    await requireAppSession();

    expect(redirectMock).toHaveBeenCalledWith("/login");
  });

  it("redirects to /login when only the demo email fallback is available", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
    });
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VELTRIX_ADS_DEMO_USER_EMAIL", "demo@veltrix.io");

    await requireAppSession();

    expect(redirectMock).toHaveBeenCalledWith("/login");
  });

  it("redirects to /login when the session service is down", async () => {
    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: "session-123" }),
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("network down")),
    );

    await requireAppSession();

    expect(redirectMock).toHaveBeenCalledWith("/login");
  });
});
