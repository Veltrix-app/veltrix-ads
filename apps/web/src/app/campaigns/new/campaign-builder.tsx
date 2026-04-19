"use client";

import { useRouter } from "next/navigation";
import { startTransition, useState } from "react";
import type {
  CampaignBuilderData,
  MarketplaceListing,
} from "@/lib/veltrix-data";
import {
  formatCurrency,
  formatListingType,
  formatRelativeDate,
} from "@/lib/veltrix-data";

type CampaignBuilderProps = CampaignBuilderData;

type FormState = {
  title: string;
  objective: string;
  brief: string;
  successMetric: string;
  budget: string;
  currency: string;
  startsAt: string;
  endsAt: string;
  notes: string;
  status: "DRAFT" | "ACTIVE";
};

type SelectedTargetState = {
  listingSlug: string;
  listingTitle: string;
  packageId: string;
  targetNote: string;
};

const initialFormState: FormState = {
  title: "",
  objective: "",
  brief: "",
  successMetric: "",
  budget: "",
  currency: "USD",
  startsAt: "",
  endsAt: "",
  notes: "",
  status: "DRAFT",
};

export function CampaignBuilder({
  workspace,
  catalog,
  note,
}: CampaignBuilderProps) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(initialFormState);
  const [targets, setTargets] = useState<Record<string, SelectedTargetState>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedTargets = Object.values(targets);
  const estimatedSpend = selectedTargets.reduce((sum, target) => {
    const listing = catalog.find((item) => item.slug === target.listingSlug);
    const selectedPackage = listing?.packages.find(
      (pkg) => pkg.id === target.packageId,
    );

    return sum + (selectedPackage?.price ?? listing?.basePrice ?? 0);
  }, 0);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (selectedTargets.length === 0) {
      setError("Select at least one listing before launching the campaign.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const payload = {
      title: form.title.trim(),
      objective: form.objective.trim(),
      brief: optionalText(form.brief),
      successMetric: optionalText(form.successMetric),
      budget: Number(form.budget || 0),
      currency: form.currency.trim().toUpperCase() || "USD",
      status: form.status,
      startsAt: optionalDate(form.startsAt),
      endsAt: optionalDate(form.endsAt),
      notes: optionalText(form.notes),
      targets: selectedTargets.map((target) => ({
        listingSlug: target.listingSlug,
        packageId: target.packageId || undefined,
        notes: optionalText(target.targetNote),
      })),
    };

    try {
      const response = await fetch("/api/campaigns", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = (await response.json().catch(() => null)) as
        | { slug?: string; message?: string }
        | null;

      if (!response.ok || !result?.slug) {
        setError(result?.message || "Campaign creation failed.");
        return;
      }

      startTransition(() => {
        router.push(`/campaigns/${result.slug}`);
      });
    } catch {
      setError("The builder could not reach the API. Start apps/api and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function toggleTarget(listing: MarketplaceListing) {
    setTargets((current) => {
      if (current[listing.slug]) {
        const next = { ...current };
        delete next[listing.slug];
        return next;
      }

      const firstPackage = listing.packages[0];

      return {
        ...current,
        [listing.slug]: {
          listingSlug: listing.slug,
          listingTitle: listing.title,
          packageId: firstPackage?.id || "",
          targetNote: "",
        },
      };
    });
  }

  function updateTarget(
    listingSlug: string,
    patch: Partial<SelectedTargetState>,
  ) {
    setTargets((current) => {
      const existing = current[listingSlug];

      if (!existing) {
        return current;
      }

      return {
        ...current,
        [listingSlug]: {
          ...existing,
          ...patch,
        },
      };
    });
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-6 xl:grid-cols-[1.12fr_0.88fr]">
      <div className="grid gap-6">
        <section className="dashboard-enter overflow-hidden rounded-[2rem] border border-white/10 bg-[#07111a]/94 [animation-delay:100ms]">
          <div className="relative overflow-hidden border-b border-white/10 px-7 py-8">
            <div className="absolute inset-x-0 top-0 h-32 bg-[radial-gradient(circle_at_top_left,rgba(142,242,222,0.16),transparent_48%),radial-gradient(circle_at_top_right,rgba(255,191,116,0.14),transparent_42%)]" />
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <p className="text-xs uppercase tracking-[0.34em] text-[#8ef2de]">
                  Campaign studio
                </p>
                <h1 className="mt-3 text-4xl font-semibold tracking-[-0.05em] text-white sm:text-5xl">
                  Compose the next advertiser-side operation
                </h1>
                <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-400">
                  Lock the brief, budget, and launch window first, then wire in marketplace supply
                  with package-level precision.
                </p>
              </div>

              <div className="grid gap-2 text-sm text-slate-300">
                <div className="flex justify-between gap-10">
                  <span className="text-slate-500">Workspace</span>
                  <span>{workspace.organizationName}</span>
                </div>
                <div className="flex justify-between gap-10">
                  <span className="text-slate-500">Mode</span>
                  <span>{workspace.mode === "live" ? "Live API" : "Fallback shell"}</span>
                </div>
                <div className="flex justify-between gap-10">
                  <span className="text-slate-500">Operator role</span>
                  <span>{workspace.role}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="px-7 py-5">
            <p className="text-sm leading-7 text-slate-400">{note}</p>
          </div>
        </section>

        <section className="dashboard-enter rounded-[2rem] border border-white/10 bg-[#0b1521]/92 p-7 [animation-delay:180ms]">
          <div className="border-b border-white/10 pb-5">
            <p className="text-xs uppercase tracking-[0.28em] text-[#ffbf74]">
              Campaign framing
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">
              Tell the system what this launch is trying to do
            </h2>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <label className="grid gap-2 md:col-span-2">
              <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                Campaign title
              </span>
              <input
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({ ...current, title: event.target.value }))
                }
                placeholder="Genesis week operator push"
                className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                required
              />
            </label>

            <label className="grid gap-2 md:col-span-2">
              <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                Objective
              </span>
              <textarea
                value={form.objective}
                onChange={(event) =>
                  setForm((current) => ({ ...current, objective: event.target.value }))
                }
                placeholder="Drive founder-led social proof, creator trust, and booked pilot calls during launch week."
                className="min-h-28 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                required
              />
            </label>

            <label className="grid gap-2">
              <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                Budget
              </span>
              <input
                value={form.budget}
                onChange={(event) =>
                  setForm((current) => ({ ...current, budget: event.target.value }))
                }
                inputMode="decimal"
                placeholder="6200"
                className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                required
              />
            </label>

            <label className="grid gap-2">
              <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                Currency
              </span>
              <input
                value={form.currency}
                onChange={(event) =>
                  setForm((current) => ({ ...current, currency: event.target.value }))
                }
                maxLength={3}
                className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 uppercase text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
              />
            </label>

            <label className="grid gap-2">
              <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                Starts at
              </span>
              <input
                type="date"
                value={form.startsAt}
                onChange={(event) =>
                  setForm((current) => ({ ...current, startsAt: event.target.value }))
                }
                className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
              />
            </label>

            <label className="grid gap-2">
              <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                Ends at
              </span>
              <input
                type="date"
                value={form.endsAt}
                onChange={(event) =>
                  setForm((current) => ({ ...current, endsAt: event.target.value }))
                }
                className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
              />
            </label>

            <label className="grid gap-2">
              <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                Status on create
              </span>
              <select
                value={form.status}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    status: event.target.value as FormState["status"],
                  }))
                }
                className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
              >
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
              </select>
            </label>

            <label className="grid gap-2">
              <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                Success metric
              </span>
              <input
                value={form.successMetric}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    successMetric: event.target.value,
                  }))
                }
                placeholder="Booked founder calls"
                className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
              />
            </label>

            <label className="grid gap-2 md:col-span-2">
              <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                Brief
              </span>
              <textarea
                value={form.brief}
                onChange={(event) =>
                  setForm((current) => ({ ...current, brief: event.target.value }))
                }
                placeholder="Narrative direction, CTA, offer constraints, and founder message."
                className="min-h-32 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
              />
            </label>

            <label className="grid gap-2 md:col-span-2">
              <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                Internal notes
              </span>
              <textarea
                value={form.notes}
                onChange={(event) =>
                  setForm((current) => ({ ...current, notes: event.target.value }))
                }
                placeholder="Who needs approval, what is fixed, and what can still move."
                className="min-h-28 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
              />
            </label>
          </div>
        </section>

        <section className="dashboard-enter rounded-[2rem] border border-white/10 bg-[#08131f]/92 p-7 [animation-delay:260ms]">
          <div className="flex flex-col gap-4 border-b border-white/10 pb-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs uppercase tracking-[0.28em] text-[#8ef2de]">
                Target selection
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">
                Pick marketplace supply package by package
              </h2>
            </div>
            <div className="text-sm text-slate-400">
              {catalog.length} visible listings / {selectedTargets.length} selected
            </div>
          </div>

          <div className="mt-4 divide-y divide-white/8">
            {catalog.map((listing) => {
              const selectedTarget = targets[listing.slug];
              const listingPrice = selectedTarget?.packageId
                ? listing.packages.find((pkg) => pkg.id === selectedTarget.packageId)
                    ?.price ?? listing.basePrice
                : listing.basePrice;

              return (
                <article key={listing.id} className="grid gap-4 py-6">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="max-w-3xl">
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="text-xl font-medium text-white">{listing.title}</p>
                        <span className="rounded-full border border-white/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-slate-300">
                          {formatListingType(listing.type)}
                        </span>
                        <span className="rounded-full border border-[#ffbf74]/20 bg-[#ffbf74]/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-[#ffbf74]">
                          Updated {formatRelativeDate(listing.updatedAt)}
                        </span>
                      </div>
                      <p className="mt-3 text-sm leading-7 text-slate-400">
                        {listing.summary}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center gap-4 text-xs uppercase tracking-[0.18em] text-slate-500">
                        <span>{listing.organization.name}</span>
                        <span>
                          {listing.creator?.displayName ||
                            listing.creator?.handle ||
                            "Organization-run"}
                        </span>
                        <span>{listing.packages.length} packages</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                          Current ticket
                        </p>
                        <p className="mt-2 text-lg font-medium text-white">
                          {formatCurrency(listingPrice, listing.currency)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleTarget(listing)}
                        className={`rounded-full px-5 py-3 text-sm font-medium transition ${
                          selectedTarget
                            ? "border border-[#8ef2de]/30 bg-[#8ef2de]/12 text-[#8ef2de] hover:bg-[#8ef2de]/18"
                            : "border border-white/10 bg-white/[0.04] text-white hover:border-[#8ef2de]/30 hover:text-[#8ef2de]"
                        }`}
                      >
                        {selectedTarget ? "Selected" : "Add target"}
                      </button>
                    </div>
                  </div>

                  {selectedTarget ? (
                    <div className="grid gap-4 rounded-[1.6rem] border border-[#8ef2de]/15 bg-[#0d1d24] p-5 lg:grid-cols-[1fr_0.9fr]">
                      <div className="grid gap-4">
                        <div className="grid gap-3 md:grid-cols-2">
                          {listing.packages.length > 0 ? (
                            listing.packages.map((pkg) => {
                              const active = selectedTarget.packageId === pkg.id;

                              return (
                                <button
                                  key={pkg.id}
                                  type="button"
                                  onClick={() =>
                                    updateTarget(listing.slug, { packageId: pkg.id })
                                  }
                                  className={`rounded-[1.4rem] border px-4 py-4 text-left transition ${
                                    active
                                      ? "border-[#8ef2de]/40 bg-[#8ef2de]/10"
                                      : "border-white/10 bg-white/[0.02] hover:border-white/20"
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-4">
                                    <div>
                                      <p className="text-base font-medium text-white">
                                        {pkg.name}
                                      </p>
                                      <p className="mt-2 text-sm leading-6 text-slate-400">
                                        {pkg.description}
                                      </p>
                                    </div>
                                    <span className="text-sm text-[#ffbf74]">
                                      {formatCurrency(pkg.price, pkg.currency)}
                                    </span>
                                  </div>
                                  <div className="mt-4 flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.16em] text-slate-500">
                                    <span>{pkg.deliverables.length} deliverables</span>
                                    <span>
                                      {pkg.turnaroundDays
                                        ? `${pkg.turnaroundDays} days`
                                        : "Open turnaround"}
                                    </span>
                                  </div>
                                </button>
                              );
                            })
                          ) : (
                            <div className="rounded-[1.4rem] border border-dashed border-white/10 bg-white/[0.02] px-4 py-5 text-sm leading-7 text-slate-400">
                              This listing has no active package rows, so the campaign will target the
                              listing at its base price.
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid gap-3">
                        <label className="grid gap-2">
                          <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                            Target note
                          </span>
                          <textarea
                            value={selectedTarget.targetNote}
                            onChange={(event) =>
                              updateTarget(listing.slug, {
                                targetNote: event.target.value,
                              })
                            }
                            placeholder="What this creator/package should do inside the campaign."
                            className="min-h-32 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                          />
                        </label>

                        <div className="rounded-[1.4rem] border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-slate-300">
                          <p className="text-xs uppercase tracking-[0.22em] text-slate-500">
                            Selected creator fit
                          </p>
                          <p className="mt-3 text-white">
                            {listing.creator?.displayName ||
                              listing.creator?.handle ||
                              listing.organization.name}
                          </p>
                          <p className="mt-2 leading-7 text-slate-400">
                            {listing.creator?.bio ||
                              "Organization-led supply without an attached creator bio yet."}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      </div>

      <aside className="dashboard-enter h-fit rounded-[2rem] border border-white/10 bg-[#111827]/92 p-7 [animation-delay:220ms] xl:sticky xl:top-6">
        <p className="text-xs uppercase tracking-[0.28em] text-[#ffbf74]">
          Execution rail
        </p>
        <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">
          Live campaign summary
        </h2>

        <div className="mt-6 grid gap-3 border-y border-white/10 py-5 text-sm text-slate-300">
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Organization</span>
            <span>{workspace.organizationName}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Selected targets</span>
            <span>{selectedTargets.length}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Estimated spend</span>
            <span>{formatCurrency(estimatedSpend, form.currency || "USD")}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Launch window</span>
            <span>
              {form.startsAt && form.endsAt
                ? `${form.startsAt} to ${form.endsAt}`
                : form.startsAt || form.endsAt || "Open"}
            </span>
          </div>
        </div>

        <div className="mt-6 space-y-4">
          <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] px-4 py-4">
            <p className="text-xs uppercase tracking-[0.22em] text-slate-500">
              Campaign title
            </p>
            <p className="mt-3 text-lg text-white">
              {form.title.trim() || "Untitled operation"}
            </p>
            <p className="mt-3 text-sm leading-7 text-slate-400">
              {form.objective.trim() ||
                "Define the mission and the builder will turn it into a targetable operator brief."}
            </p>
          </div>

          <div className="grid gap-3">
            {selectedTargets.length > 0 ? (
              selectedTargets.map((target) => {
                const listing = catalog.find((item) => item.slug === target.listingSlug);
                const selectedPackage = listing?.packages.find(
                  (pkg) => pkg.id === target.packageId,
                );

                return (
                  <div
                    key={target.listingSlug}
                    className="rounded-[1.35rem] border border-white/10 bg-white/[0.03] px-4 py-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-white">
                          {target.listingTitle}
                        </p>
                        <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-500">
                          {selectedPackage?.name || "Listing-level target"}
                        </p>
                      </div>
                      <span className="text-sm text-[#8ef2de]">
                        {formatCurrency(
                          selectedPackage?.price ?? listing?.basePrice ?? 0,
                          selectedPackage?.currency ?? listing?.currency ?? form.currency,
                        )}
                      </span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-[1.35rem] border border-dashed border-white/10 bg-white/[0.02] px-4 py-5 text-sm leading-7 text-slate-400">
                No targets selected yet. Start by adding marketplace supply from the left column.
              </div>
            )}
          </div>

          {error ? (
            <div className="rounded-[1.35rem] border border-rose-400/20 bg-rose-400/10 px-4 py-4 text-sm leading-7 text-rose-100">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-[#8ef2de] px-5 py-4 text-sm font-semibold text-[#041018] transition hover:bg-[#a5f5e5] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Launching campaign..." : "Create campaign"}
          </button>
        </div>
      </aside>
    </form>
  );
}

function optionalText(value: string) {
  const normalized = value.trim();
  return normalized ? normalized : undefined;
}

function optionalDate(value: string) {
  if (!value) {
    return undefined;
  }

  return new Date(`${value}T00:00:00.000Z`).toISOString();
}
