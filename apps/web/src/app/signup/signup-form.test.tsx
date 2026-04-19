import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { refreshMock, replaceMock } = vi.hoisted(() => ({
  refreshMock: vi.fn(),
  replaceMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: refreshMock,
    replace: replaceMock,
  }),
}));

import { SignupForm } from "./signup-form";

describe("SignupForm", () => {
  beforeEach(() => {
    refreshMock.mockReset();
    replaceMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("posts the submitted registration details to the Next auth proxy", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ user: { email: "founder@veltrix.io" } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    global.fetch = fetchMock as typeof fetch;

    render(<SignupForm />);

    await user.type(screen.getByLabelText(/display name/i), "Veltrix Founder");
    await user.type(screen.getByLabelText(/email/i), "founder@veltrix.io");
    await user.type(screen.getByLabelText(/^password/i), "supersecret");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/register",
      expect.objectContaining({
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );

    const [, requestInit] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(JSON.parse(String(requestInit.body))).toEqual({
      displayName: "Veltrix Founder",
      email: "founder@veltrix.io",
      password: "supersecret",
    });
  });

  it("surfaces the API error message when registration fails", async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: "Email is already in use." }), {
        status: 409,
        headers: { "content-type": "application/json" },
      }),
    ) as typeof fetch;

    render(<SignupForm />);

    await user.type(screen.getByLabelText(/display name/i), "Veltrix Founder");
    await user.type(screen.getByLabelText(/email/i), "founder@veltrix.io");
    await user.type(screen.getByLabelText(/^password/i), "supersecret");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByText("Email is already in use.")).toBeInTheDocument();
    expect(replaceMock).not.toHaveBeenCalled();
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it("redirects into the app shell after a successful sign-up", async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ user: { email: "founder@veltrix.io" } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    ) as typeof fetch;

    render(<SignupForm />);

    await user.type(screen.getByLabelText(/display name/i), "Veltrix Founder");
    await user.type(screen.getByLabelText(/email/i), "founder@veltrix.io");
    await user.type(screen.getByLabelText(/^password/i), "supersecret");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/");
      expect(refreshMock).toHaveBeenCalled();
    });
  });

  it("surfaces the outage message when the auth proxy cannot be reached", async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockRejectedValue(new Error("network down")) as typeof fetch;

    render(<SignupForm />);

    await user.type(screen.getByLabelText(/display name/i), "Veltrix Founder");
    await user.type(screen.getByLabelText(/email/i), "founder@veltrix.io");
    await user.type(screen.getByLabelText(/^password/i), "supersecret");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(
      await screen.findByText(
        "Unable to create the account. Check the auth service and try again.",
      ),
    ).toBeInTheDocument();
    expect(replaceMock).not.toHaveBeenCalled();
    expect(refreshMock).not.toHaveBeenCalled();
  });
});
