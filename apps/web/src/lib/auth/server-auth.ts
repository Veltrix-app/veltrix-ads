import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE_NAME } from "./session-cookie";

const apiBaseUrl =
  process.env.VELTRIX_ADS_API_URL?.replace(/\/$/, "") ?? "http://localhost:4001";

type SessionHeaders =
  | {
      "x-veltrix-session-token": string;
    }
  | {
      "x-veltrix-user-email": string;
    };

type SessionTokenHeaders = {
  "x-veltrix-session-token": string;
};

async function readServerSessionCookie() {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME);
}

function isDevelopmentAuthFallbackEnabled() {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.VELTRIX_ENABLE_DEV_AUTH === "true"
  );
}

export async function getServerSessionAuthHeaders(): Promise<SessionTokenHeaders | null> {
  const sessionCookie = await readServerSessionCookie();
  const sessionToken = sessionCookie?.value ?? null;

  if (sessionToken) {
    return { "x-veltrix-session-token": sessionToken };
  }

  if (sessionCookie && !sessionToken?.trim()) {
    return null;
  }

  return null;
}

export async function getServerAuthHeaders(): Promise<SessionHeaders | null> {
  const sessionHeaders = await getServerSessionAuthHeaders();

  if (sessionHeaders) {
    return sessionHeaders;
  }

  const sessionCookie = await readServerSessionCookie();

  if (sessionCookie) {
    return null;
  }

  const demoUserEmail = process.env.VELTRIX_ADS_DEMO_USER_EMAIL;

  if (isDevelopmentAuthFallbackEnabled() && demoUserEmail) {
    return { "x-veltrix-user-email": demoUserEmail };
  }

  return null;
}

export async function getOptionalSession(): Promise<Record<string, unknown> | null> {
  const headers = await getServerSessionAuthHeaders();

  if (!headers) {
    return null;
  }

  try {
    const response = await fetch(`${apiBaseUrl}/auth/session`, {
      headers,
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function requireAppSession() {
  const session = await getOptionalSession();

  if (!session) {
    redirect("/login");
  }

  return session;
}
