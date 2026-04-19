import { NextResponse } from "next/server";
import { getServerSessionAuthHeaders } from "@/lib/auth/server-auth";

const apiBaseUrl =
  process.env.VELTRIX_ADS_API_URL?.replace(/\/$/, "") || "http://localhost:4001";

type ForwardCampaignMutationOptions = {
  path: string;
  method: "PATCH" | "POST";
  missingConfigMessage: string;
  unavailableMessage: string;
  fallbackErrorMessage: string;
};

export async function forwardCampaignMutation(
  request: Request,
  options: ForwardCampaignMutationOptions,
) {
  const authHeaders = await getServerSessionAuthHeaders();

  if (!authHeaders) {
    return NextResponse.json(
      {
        message: "Sign in to continue.",
      },
      { status: 401 },
    );
  }

  try {
    const body = (await request.json()) as unknown;

    const response = await fetch(`${apiBaseUrl}${options.path}`, {
      method: options.method,
      headers: {
        "content-type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const payload = (await response.json().catch(() => null)) as
      | Record<string, unknown>
      | null;

    if (!response.ok) {
      return NextResponse.json(
        {
          message: extractErrorMessage(payload, options.fallbackErrorMessage),
        },
        { status: response.status },
      );
    }

    return NextResponse.json(payload, { status: response.status });
  } catch {
    return NextResponse.json(
      {
        message: options.unavailableMessage,
      },
      { status: 502 },
    );
  }
}

function extractErrorMessage(
  payload: Record<string, unknown> | null,
  fallback: string,
) {
  if (!payload) {
    return fallback;
  }

  const message = payload.message;

  if (typeof message === "string") {
    return message;
  }

  if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
    return message.join(" ");
  }

  return fallback;
}
