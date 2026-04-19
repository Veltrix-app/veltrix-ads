"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { OperationsOverview } from "@/lib/veltrix-data";
import {
  formatCampaignStatus,
  formatCurrency,
  formatDateTime,
  formatDisputePriority,
  formatDisputeStatus,
  formatFinanceEventType,
  formatListingType,
  formatPayoutStatus,
  formatProviderLabel,
} from "@/lib/veltrix-data";

type OpsConsoleProps = {
  initialOverview: OperationsOverview;
};

type DisputeAction = "INVESTIGATE" | "RELEASE" | "REFUND";

type DisputeFormState = {
  priority: string;
  note: string;
};

const disputePriorityOptions = ["LOW", "MEDIUM", "HIGH"];

export function OpsConsole({ initialOverview }: OpsConsoleProps) {
  const [overview, setOverview] = useState(initialOverview);
  const [forms, setForms] = useState(() => createDisputeFormMap(initialOverview));
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeDisputeId, setActiveDisputeId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function updateForm(disputeId: string, patch: Partial<DisputeFormState>) {
    setForms((current) => ({
      ...current,
      [disputeId]: {
        ...current[disputeId],
        ...patch,
      },
    }));
  }

  function handleDisputeAction(disputeId: string, action: DisputeAction) {
    const form = forms[disputeId];

    if (!form) {
      return;
    }

    setFeedback(null);
    setError(null);
    setActiveDisputeId(disputeId);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/ops/disputes/${disputeId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            action,
            priority: form.priority,
            note: form.note.trim() || null,
          }),
        });

        const payload = (await response.json().catch(() => null)) as
          | OperationsOverview
          | { message?: string | string[] }
          | null;

        if (!response.ok) {
          throw new Error(readErrorMessage(payload, "Unable to update dispute."));
        }

        setOverview(payload as OperationsOverview);
        setForms(createDisputeFormMap(payload as OperationsOverview));
        setFeedback(actionFeedback[action]);
      } catch (requestError) {
        setError(readErrorMessage(requestError, "Unable to update dispute."));
      } finally {
        setActiveDisputeId(null);
      }
    });
  }

  return (
    <main className="min-h-screen overflow-hidden px-6 py-6 sm:px-10">
      <div className="ambient-grid pointer-events-none fixed inset-0 opacity-70" />
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header className="dashboard-enter flex flex-col gap-5 border-b border-white/10 pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-[0.34em] text-[#ffbf74]">
              Veltrix Ads / Operations
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <h1 className="text-4xl font-semibold tracking-[-0.05em] text-white sm:text-5xl">
                Admin queue for disputes, finance, and review pressure
              </h1>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.2em] text-slate-300">
                {overview.mode === "live" ? "Live API" : "Fallback shell"}
              </span>
            </div>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-400">
              {overview.note}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Link
              href="/"
              className="rounded-full border border-white/10 px-4 py-2 text-slate-300 transition hover:border-white/20 hover:text-white"
            >
              Back to dashboard
            </Link>
            <Link
              href="/campaigns/new"
              className="rounded-full border border-[#8ef2de]/30 bg-[#8ef2de]/10 px-4 py-2 text-[#8ef2de] transition hover:bg-[#8ef2de]/16"
            >
              New campaign
            </Link>
            <span className="rounded-full border border-[#ffbf74]/20 bg-[#ffbf74]/10 px-3 py-1 text-[#ffbf74]">
              {overview.organization.name}
            </span>
            <span className="rounded-full border border-white/10 px-3 py-1 text-slate-300">
              Provider: {formatProviderLabel(overview.providerMode)}
            </span>
          </div>
        </header>

        {(feedback || error) && (
          <section
            className={`dashboard-enter rounded-[1.5rem] border px-5 py-4 text-sm ${
              error
                ? "border-rose-400/30 bg-rose-400/10 text-rose-100"
                : "border-[#8ef2de]/30 bg-[#8ef2de]/10 text-[#b8fff1]"
            }`}
          >
            {error ?? feedback}
          </section>
        )}

        <section className="grid gap-4 md:grid-cols-5">
          {[
            {
              label: "Open disputes",
              value: overview.summary.openDisputes,
              detail: "Targets blocked by unresolved finance risk.",
            },
            {
              label: "Investigating",
              value: overview.summary.investigatingDisputes,
              detail: "Disputes parked in operator investigation.",
            },
            {
              label: "Payout ready",
              value: overview.summary.payoutReadyTargets,
              detail: "Targets cleared for release after proof validation.",
            },
            {
              label: "Held targets",
              value: overview.summary.heldTargets,
              detail: "Manual holds or timing stops on funded work.",
            },
            {
              label: "Review queue",
              value: overview.summary.reviewQueueTargets,
              detail: "Targets still carrying pending submissions or proofs.",
            },
          ].map((stat, index) => (
            <article
              key={stat.label}
              className={`dashboard-enter rounded-[1.7rem] border border-white/10 bg-[#09131f]/92 p-5 [animation-delay:${index * 70}ms]`}
            >
              <p className="text-xs uppercase tracking-[0.22em] text-slate-500">
                {stat.label}
              </p>
              <p className="mt-3 text-3xl font-semibold text-white">{stat.value}</p>
              <p className="mt-2 text-sm leading-6 text-slate-400">{stat.detail}</p>
            </article>
          ))}
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
          <section className="dashboard-enter rounded-[2rem] border border-white/10 bg-[#08131f]/92 p-7 [animation-delay:120ms]">
            <div className="flex flex-col gap-3 border-b border-white/10 pb-5 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-[#ffbf74]">
                  Dispute queue
                </p>
                <h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-white">
                  Resolve blocked payouts from one board
                </h2>
              </div>
              <span className="text-sm text-slate-500">
                {overview.queues.disputes.length} active cases
              </span>
            </div>

            <div className="mt-6 grid gap-5">
              {overview.queues.disputes.length ? (
                overview.queues.disputes.map((dispute) => {
                  const form = forms[dispute.id];
                  const isSaving = isPending && activeDisputeId === dispute.id;

                  return (
                    <article
                      key={dispute.id}
                      className="rounded-[1.6rem] border border-white/10 bg-white/[0.03] p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="max-w-2xl">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full border border-[#ffbf74]/20 bg-[#ffbf74]/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-[#ffbf74]">
                              {formatDisputeStatus(dispute.status)}
                            </span>
                            <span className="rounded-full border border-white/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-slate-300">
                              {formatDisputePriority(dispute.priority)}
                            </span>
                          </div>
                          <h3 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-white">
                            {dispute.title}
                          </h3>
                          <p className="mt-3 text-sm leading-7 text-slate-400">
                            {dispute.description || "No dispute note supplied yet."}
                          </p>
                        </div>

                        <div className="grid gap-2 text-sm text-slate-300">
                          <div className="flex justify-between gap-8">
                            <span className="text-slate-500">Opened</span>
                            <span>{formatDateTime(dispute.openedAt)}</span>
                          </div>
                          <div className="flex justify-between gap-8">
                            <span className="text-slate-500">Payout state</span>
                            <span>{formatPayoutStatus(dispute.target.payoutStatus)}</span>
                          </div>
                          <div className="flex justify-between gap-8">
                            <span className="text-slate-500">Amount</span>
                            <span>
                              {formatCurrency(dispute.target.quotedPrice, dispute.target.currency)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-slate-400">
                        <Link
                          href={`/campaigns/${dispute.target.campaignSlug}`}
                          className="rounded-full border border-white/10 px-3 py-1 transition hover:border-white/20 hover:text-white"
                        >
                          {dispute.target.campaignTitle}
                        </Link>
                        <span>{dispute.target.listingTitleSnapshot}</span>
                        <span>
                          Opened by {dispute.openedBy?.displayName || dispute.openedBy?.email || "operator"}
                        </span>
                      </div>

                      <div className="mt-5 grid gap-4 lg:grid-cols-[0.28fr_1fr]">
                        <label className="grid gap-2">
                          <span className="text-xs uppercase tracking-[0.2em] text-slate-500">
                            Priority
                          </span>
                          <select
                            value={form?.priority || dispute.priority}
                            onChange={(event) =>
                              updateForm(dispute.id, { priority: event.target.value })
                            }
                            className="rounded-2xl border border-white/10 bg-[#0b1521] px-4 py-3 text-sm text-white outline-none transition focus:border-[#ffbf74]/40"
                          >
                            {disputePriorityOptions.map((option) => (
                              <option key={option} value={option}>
                                {formatDisputePriority(option)}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="grid gap-2">
                          <span className="text-xs uppercase tracking-[0.2em] text-slate-500">
                            Operator note
                          </span>
                          <textarea
                            value={form?.note || ""}
                            onChange={(event) =>
                              updateForm(dispute.id, { note: event.target.value })
                            }
                            rows={3}
                            className="rounded-[1.5rem] border border-white/10 bg-[#0b1521] px-4 py-3 text-sm leading-6 text-white outline-none transition focus:border-[#ffbf74]/40"
                            placeholder="Capture what changed, what evidence was reviewed, or why the resolution is safe."
                          />
                        </label>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleDisputeAction(dispute.id, "INVESTIGATE")}
                          disabled={isSaving}
                          className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:border-white/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Mark investigating
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDisputeAction(dispute.id, "RELEASE")}
                          disabled={isSaving}
                          className="rounded-full border border-[#8ef2de]/30 bg-[#8ef2de]/10 px-4 py-2 text-sm text-[#8ef2de] transition hover:bg-[#8ef2de]/16 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Release payout
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDisputeAction(dispute.id, "REFUND")}
                          disabled={isSaving}
                          className="rounded-full border border-rose-400/30 bg-rose-400/10 px-4 py-2 text-sm text-rose-100 transition hover:bg-rose-400/16 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Refund escrow
                        </button>
                        {isSaving && (
                          <span className="text-sm text-slate-500">
                            Applying dispute action...
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })
              ) : (
                <EmptyPanel
                  title="No open disputes"
                  body="The local finance rail is clear right now. New disputes will appear here as soon as a target is pushed into dispute state."
                />
              )}
            </div>
          </section>

          <aside className="dashboard-enter grid gap-6 [animation-delay:180ms]">
            <QueuePanel
              eyebrow="Payout ready"
              title="Targets cleared for release"
              items={overview.queues.payoutReady}
              emptyTitle="No release-ready targets"
              emptyBody="Approved proofs with funded escrow will surface here for final payout action."
            />
            <QueuePanel
              eyebrow="Held"
              title="Manual holds and stalled cashflow"
              items={overview.queues.held}
              emptyTitle="No held targets"
              emptyBody="Timing blocks and manual finance holds will surface here."
            />
          </aside>
        </section>

        <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
          <section className="dashboard-enter rounded-[2rem] border border-white/10 bg-[#09111b]/94 p-7 [animation-delay:240ms]">
            <div className="flex items-end justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-[#8ef2de]">
                  Review pressure
                </p>
                <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-white">
                  Targets still waiting on human review
                </h2>
              </div>
              <span className="text-sm text-slate-500">
                {overview.queues.reviewQueue.length} targets
              </span>
            </div>

            <div className="mt-5 grid gap-4">
              {overview.queues.reviewQueue.length ? (
                overview.queues.reviewQueue.map((item) => (
                  <QueueRow key={item.id} item={item} emphasizeReview />
                ))
              ) : (
                <EmptyPanel
                  title="Review queue is clear"
                  body="As soon as proofs or submissions are pending, those targets will surface here for the operator team."
                />
              )}
            </div>
          </section>

          <section className="dashboard-enter rounded-[2rem] border border-white/10 bg-[#121b29]/92 p-7 [animation-delay:320ms]">
            <div className="flex items-end justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-slate-500">
                  Event rail
                </p>
                <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-white">
                  Recent mock-provider finance events
                </h2>
              </div>
              <span className="text-sm text-slate-500">
                {overview.queues.recentEvents.length} entries
              </span>
            </div>

            <div className="mt-4 divide-y divide-white/8">
              {overview.queues.recentEvents.map((event) => (
                <article key={event.id} className="grid gap-3 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-base font-medium text-white">
                        {formatFinanceEventType(event.type)}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {event.target.campaignTitle} / {event.target.listingTitleSnapshot}
                      </p>
                    </div>
                    <span className="text-sm text-[#ffbf74]">
                      {formatCurrency(event.amount, event.currency)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-sm text-slate-400">
                    <span>{formatProviderLabel(event.provider)}</span>
                    <span>{formatDateTime(event.occurredAt)}</span>
                    <span>{event.actor?.displayName || event.actor?.email || "System"}</span>
                    {event.disputeId ? (
                      <span className="rounded-full border border-rose-400/20 bg-rose-400/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-rose-100">
                        dispute linked
                      </span>
                    ) : null}
                  </div>

                  <p className="text-sm leading-7 text-slate-400">
                    {event.note || "No operator note recorded for this event."}
                  </p>
                </article>
              ))}
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}

function QueuePanel({
  eyebrow,
  title,
  items,
  emptyTitle,
  emptyBody,
}: {
  eyebrow: string;
  title: string;
  items: OperationsOverview["queues"]["payoutReady"];
  emptyTitle: string;
  emptyBody: string;
}) {
  return (
    <section className="rounded-[2rem] border border-white/10 bg-[#121a24]/92 p-7">
      <div className="border-b border-white/10 pb-5">
        <p className="text-xs uppercase tracking-[0.28em] text-slate-500">{eyebrow}</p>
        <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-white">
          {title}
        </h2>
      </div>

      <div className="mt-5 grid gap-4">
        {items.length ? (
          items.map((item) => <QueueRow key={item.id} item={item} />)
        ) : (
          <EmptyPanel title={emptyTitle} body={emptyBody} />
        )}
      </div>
    </section>
  );
}

function QueueRow({
  item,
  emphasizeReview = false,
}: {
  item: OperationsOverview["queues"]["payoutReady"][number];
  emphasizeReview?: boolean;
}) {
  return (
    <article className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <p className="text-lg font-medium text-white">{item.listingTitleSnapshot}</p>
          <p className="mt-1 text-sm text-slate-500">
            {item.packageNameSnapshot || "Custom package"} / {formatListingType(item.listing.type)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm text-[#ffbf74]">
            {formatCurrency(item.quotedPrice, item.currency)}
          </p>
          <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-500">
            {formatPayoutStatus(item.payout.status)}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-400">
        <Link
          href={`/campaigns/${item.campaign.slug}`}
          className="rounded-full border border-white/10 px-3 py-1 transition hover:border-white/20 hover:text-white"
        >
          {item.campaign.title}
        </Link>
        <span>{formatCampaignStatus(item.campaign.status)}</span>
        <span>{formatProviderLabel(item.payout.provider)}</span>
      </div>

      <div className="mt-4 grid gap-3 text-sm text-slate-300 md:grid-cols-2">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Escrow</p>
          <p className="mt-2 text-white">{item.escrow.note || "No escrow note yet."}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
            {emphasizeReview ? "Review pressure" : "Payout rail"}
          </p>
          <p className="mt-2 text-white">
            {emphasizeReview
              ? `${item.reviewQueue.pendingSubmissions} submissions / ${item.reviewQueue.pendingProofs} proofs waiting`
              : item.payout.note || "No payout note yet."}
          </p>
        </div>
      </div>

      {item.activeDispute ? (
        <div className="mt-4 rounded-[1.2rem] border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
          Active dispute: {item.activeDispute.title}
        </div>
      ) : null}
    </article>
  );
}

function EmptyPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-[1.5rem] border border-dashed border-white/10 bg-white/[0.02] p-5">
      <p className="text-lg font-medium text-white">{title}</p>
      <p className="mt-2 text-sm leading-7 text-slate-400">{body}</p>
    </div>
  );
}

function createDisputeFormMap(overview: OperationsOverview) {
  return Object.fromEntries(
    overview.queues.disputes.map((dispute) => [
      dispute.id,
      {
        priority: dispute.priority,
        note: dispute.resolutionNote || dispute.description || "",
      },
    ]),
  ) as Record<string, DisputeFormState>;
}

function readErrorMessage(
  payload: unknown,
  fallback: string,
) {
  if (payload instanceof Error) {
    return payload.message;
  }

  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: string | string[] }).message;

    if (typeof message === "string") {
      return message;
    }

    if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
      return message.join(" ");
    }
  }

  return fallback;
}

const actionFeedback: Record<DisputeAction, string> = {
  INVESTIGATE: "Dispute moved into investigating state.",
  RELEASE: "Dispute resolved and payout released.",
  REFUND: "Dispute resolved and escrow refunded.",
};
