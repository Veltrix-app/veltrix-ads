"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const proofPoints = [
  "Provision an operator identity tied to your campaign workspace",
  "Enter the approvals rail with session-backed access",
  "Stand up supply, demand, and ops views from one command surface",
] as const;

export function SignupForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    setIsPending(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          displayName: formData.get("displayName"),
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { message?: string }
          | null;

        setError(payload?.message ?? "Unable to create the account.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Unable to create the account. Check the auth service and try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-grid pointer-events-none fixed inset-0 opacity-70" />
      <div className="auth-noise pointer-events-none fixed inset-0 opacity-60" />

      <div className="auth-shell__inner">
        <section className="auth-panel auth-panel--brand auth-enter [animation-delay:70ms]">
          <div className="auth-panel__glow" />
          <div className="relative">
            <p className="auth-eyebrow text-[#c78d62]">Veltrix Ads / Provisioning</p>
            <h1 className="auth-display mt-5 text-5xl text-white sm:text-6xl">
              Establish the operator profile before the campaign clock starts.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-slate-300">
              Create the secure access layer that connects workspace identity, campaign intent, and
              approvals throughput.
            </p>
          </div>

          <div className="auth-metric-row relative">
            <div>
              <p className="auth-label">Positioning</p>
              <p className="mt-2 text-lg text-white">Single foyer for operators and campaign leads</p>
            </div>
            <div>
              <p className="auth-label">Outcome</p>
              <p className="mt-2 text-lg text-white">Immediate handoff into the authenticated shell</p>
            </div>
          </div>
        </section>

        <section className="auth-panel auth-panel--form auth-enter [animation-delay:160ms]">
          <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <p className="auth-eyebrow text-[#8ef2de]">Operator signup</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">
                Create the access profile
              </h2>
            </div>
            <span className="rounded-full border border-[#c78d62]/30 bg-[#c78d62]/10 px-3 py-1 text-xs uppercase tracking-[0.22em] text-[#d7ab87]">
              Session setup
            </span>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 grid gap-5">
            <label className="auth-field">
              <span className="auth-label">Display name</span>
              <input
                name="displayName"
                type="text"
                autoComplete="name"
                className="auth-input"
                placeholder="Veltrix Founder"
              />
            </label>

            <label className="auth-field">
              <span className="auth-label">Email</span>
              <input
                name="email"
                type="email"
                autoComplete="email"
                className="auth-input"
                placeholder="founder@veltrix.io"
                required
              />
            </label>

            <label className="auth-field">
              <span className="auth-label">Password</span>
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                className="auth-input"
                placeholder="Set an operator passphrase"
                required
              />
            </label>

            {error ? <p className="text-sm text-[#ffb09f]">{error}</p> : null}

            <button
              type="submit"
              disabled={isPending}
              className="auth-submit"
            >
              {isPending ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-400">
            Already provisioned?{" "}
            <Link href="/login" className="text-[#d7ab87] transition hover:text-[#f1c8a8]">
              Log in
            </Link>
          </p>
        </section>

        <aside className="auth-panel auth-panel--proof auth-enter [animation-delay:240ms]">
          <p className="auth-eyebrow text-[#c78d62]">What unlocks after sign-up</p>
          <div className="mt-5 grid gap-4">
            {proofPoints.map((point, index) => (
              <div key={point} className="auth-proof-item">
                <span className="auth-proof-index">0{index + 1}</span>
                <p className="text-sm leading-7 text-slate-300">{point}</p>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </main>
  );
}
