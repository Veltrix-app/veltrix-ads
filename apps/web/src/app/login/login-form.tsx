"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const proofPoints = [
  "Campaign board access with live operator context",
  "Protected payout, dispute, and approvals workflow",
  "Marketplace supply visibility across active accounts",
] as const;

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    setIsPending(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { message?: string }
          | null;

        setError(payload?.message ?? "Unable to sign in.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Unable to sign in. Check the auth service and try again.");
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
            <p className="auth-eyebrow text-[#c78d62]">Veltrix Ads / Access</p>
            <h1 className="auth-display mt-5 text-5xl text-white sm:text-6xl">
              Re-enter the campaign command system.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-slate-300">
              Operator workspace for marketplace supply, campaign orchestration, and approvals that
              cannot drift.
            </p>
          </div>

          <div className="auth-metric-row relative">
            <div>
              <p className="auth-label">Environment</p>
              <p className="mt-2 text-lg text-white">Dark graphite operator foyer</p>
            </div>
            <div>
              <p className="auth-label">Signal</p>
              <p className="mt-2 text-lg text-white">Secure session handoff to the web shell</p>
            </div>
          </div>
        </section>

        <section className="auth-panel auth-panel--form auth-enter [animation-delay:160ms]">
          <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <p className="auth-eyebrow text-[#8ef2de]">Operator login</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">
                Authenticate and resume control
              </h2>
            </div>
            <span className="rounded-full border border-[#c78d62]/30 bg-[#c78d62]/10 px-3 py-1 text-xs uppercase tracking-[0.22em] text-[#d7ab87]">
              Secure path
            </span>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 grid gap-5">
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
                autoComplete="current-password"
                className="auth-input"
                placeholder="Enter your operator passphrase"
                required
              />
            </label>

            {error ? <p className="text-sm text-[#ffb09f]">{error}</p> : null}

            <button
              type="submit"
              disabled={isPending}
              className="auth-submit"
            >
              {isPending ? "Signing in..." : "Log in"}
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-400">
            New to the operator shell?{" "}
            <Link href="/signup" className="text-[#d7ab87] transition hover:text-[#f1c8a8]">
              Create an account
            </Link>
          </p>
        </section>

        <aside className="auth-panel auth-panel--proof auth-enter [animation-delay:240ms]">
          <p className="auth-eyebrow text-[#c78d62]">What unlocks after sign-in</p>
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
