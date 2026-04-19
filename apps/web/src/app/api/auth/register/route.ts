import { NextResponse } from "next/server";
import { applySessionCookie } from "@/lib/auth/session-cookie";

const apiBaseUrl =
  process.env.VELTRIX_ADS_API_URL?.replace(/\/$/, "") ?? "http://localhost:4001";

type AuthSuccessPayload = {
  access: Record<string, unknown>;
  session: {
    token: string;
    expiresAt: string;
  };
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as unknown;
    const response = await fetch(`${apiBaseUrl}/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      return NextResponse.json(payload, { status: response.status });
    }

    if (!isAuthSuccessPayload(payload)) {
      return NextResponse.json(
        { message: "The auth service returned an invalid registration response." },
        { status: 502 },
      );
    }

    const nextResponse = NextResponse.json(payload.access, {
      status: response.status,
    });

    applySessionCookie(
      nextResponse,
      payload.session.token,
      new Date(payload.session.expiresAt),
    );

    return nextResponse;
  } catch {
    return NextResponse.json(
      {
        message:
          "The registration service could not be reached. Check that apps/api is running and try again.",
      },
      { status: 502 },
    );
  }
}

function isAuthSuccessPayload(payload: unknown): payload is AuthSuccessPayload {
  if (!payload || typeof payload !== "object") {
    return false;
  }

  const authPayload = payload as Partial<AuthSuccessPayload>;

  return (
    !!authPayload.access &&
    !!authPayload.session &&
    typeof authPayload.session.token === "string" &&
    typeof authPayload.session.expiresAt === "string"
  );
}
