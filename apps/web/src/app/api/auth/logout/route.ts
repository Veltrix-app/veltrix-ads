import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
} from "@/lib/auth/session-cookie";

const apiBaseUrl =
  process.env.VELTRIX_ADS_API_URL?.replace(/\/$/, "") ?? "http://localhost:4001";

export async function POST(request: NextRequest) {
  const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  if (!sessionToken) {
    return buildLogoutResponse({ ok: true }, { status: 200 });
  }

  try {
    const response = await fetch(`${apiBaseUrl}/auth/logout`, {
      method: "POST",
      headers: {
        "x-veltrix-session-token": sessionToken,
      },
      cache: "no-store",
    });

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      return buildLogoutResponse(payload, { status: response.status });
    }

    return buildLogoutResponse({ ok: true }, { status: 200 });
  } catch {
    return buildLogoutResponse(
      {
        message:
          "The logout service could not be reached. Check that apps/api is running and try again.",
      },
      { status: 502 },
    );
  }
}

function buildLogoutResponse(body: unknown, init: ResponseInit) {
  const response = NextResponse.json(body, init);
  clearSessionCookie(response);
  return response;
}
