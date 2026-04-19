import { NextResponse } from "next/server";
import { getServerAuthHeaders } from "@/lib/auth/server-auth";

const apiBaseUrl =
  process.env.VELTRIX_ADS_API_URL?.replace(/\/$/, "") ?? "http://localhost:4001";

export async function GET() {
  const headers = await getServerAuthHeaders();

  if (!headers) {
    return NextResponse.json(
      { message: "Not authenticated." },
      { status: 401 },
    );
  }

  try {
    const response = await fetch(`${apiBaseUrl}/auth/session`, {
      headers,
      cache: "no-store",
    });

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      return NextResponse.json(payload, { status: response.status });
    }

    return NextResponse.json(payload, { status: response.status });
  } catch {
    return NextResponse.json(
      {
        message:
          "The session service could not be reached. Check that apps/api is running and try again.",
      },
      { status: 502 },
    );
  }
}
