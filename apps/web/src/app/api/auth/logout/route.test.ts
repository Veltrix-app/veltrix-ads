import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

describe("POST /api/auth/logout", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("clears the session cookie when the upstream logout returns non-ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: vi.fn().mockResolvedValue({ message: "Invalid session." }),
      }),
    );

    const request = new NextRequest("http://localhost:3000/api/auth/logout", {
      method: "POST",
      headers: {
        cookie: "veltrix_ads_session=session-123",
      },
    });

    const response = await POST(request);

    expect(response.status).toBe(401);
    expect(response.cookies.get("veltrix_ads_session")?.value).toBe("");
  });

  it("clears the session cookie when the upstream logout throws", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("network down")),
    );

    const request = new NextRequest("http://localhost:3000/api/auth/logout", {
      method: "POST",
      headers: {
        cookie: "veltrix_ads_session=session-123",
      },
    });

    const response = await POST(request);

    expect(response.status).toBe(502);
    expect(response.cookies.get("veltrix_ads_session")?.value).toBe("");
  });
});
