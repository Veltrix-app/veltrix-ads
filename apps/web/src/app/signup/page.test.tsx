import { describe, expect, it, vi } from "vitest";

const { getOptionalSessionMock, redirectMock } = vi.hoisted(() => ({
  getOptionalSessionMock: vi.fn(),
  redirectMock: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

vi.mock("@/lib/auth/server-auth", () => ({
  getOptionalSession: getOptionalSessionMock,
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

vi.mock("./signup-form", () => ({
  SignupForm: () => <div>Signup form</div>,
}));

import SignupPage from "./page";

describe("SignupPage", () => {
  it("redirects authenticated users to the app shell", async () => {
    getOptionalSessionMock.mockResolvedValue({ userId: "user-1" });

    await expect(SignupPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(getOptionalSessionMock).toHaveBeenCalled();
    expect(redirectMock).toHaveBeenCalledWith("/");
  });
});
