import Link from "next/link";
import {
  getServerSessionAuthHeaders,
  requireAppSession,
} from "@/lib/auth/server-auth";
import {
  formatCampaignStatus,
  formatCampaignWindow,
  formatCurrency,
  formatListingType,
  formatRelativeDate,
  getDashboardData,
} from "@/lib/veltrix-data";

const activationChecklist = [
  "Bootstrap one owner organization through /auth/bootstrap",
  "Attach a creator profile for operator-owned supply",
  "Launch the first campaign against 2-3 live listings",
  "Connect web to production auth once portal SSO is ready",
] as const;

export default async function Home() {
  await requireAppSession();
  const authHeaders = await getServerSessionAuthHeaders();
  const { workspace, campaigns, catalog, marketStats } =
    await getDashboardData(authHeaders);

  return (
    <main className="min-h-screen overflow-hidden px-6 py-6 sm:px-10">
      <div className="ambient-grid pointer-events-none fixed inset-0 opacity-70" />
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header className="dashboard-enter flex flex-col gap-5 border-b border-white/10 pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-[0.34em] text-[#8ef2de]">
              Veltrix Ads / Command
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <h1 className="text-4xl font-semibold tracking-[-0.05em] text-white sm:text-5xl">
                Marketplace supply and operator workspace
              </h1>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.2em] text-slate-300">
                {workspace.mode === "live" ? "Live API" : "Fallback shell"}
              </span>
            </div>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-400">
              Build the catalog first, then layer campaign orchestration on top. This screen tracks
              your active workspace, active campaign board, and the public listing depth advertisers
              will buy from.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Link
              href="/ops"
              className="rounded-full border border-[#ffbf74]/30 bg-[#ffbf74]/10 px-4 py-2 text-[#ffbf74] transition hover:bg-[#ffbf74]/16"
            >
              Ops queue
            </Link>
            <Link
              href="/campaigns/new"
              className="rounded-full border border-[#8ef2de]/30 bg-[#8ef2de]/10 px-4 py-2 text-[#8ef2de] transition hover:bg-[#8ef2de]/16"
            >
              New campaign
            </Link>
            <span className="rounded-full border border-[#8ef2de]/20 bg-[#8ef2de]/10 px-3 py-1 text-[#8ef2de]">
              {workspace.organizationName}
            </span>
            <span className="rounded-full border border-white/10 px-3 py-1 text-slate-300">
              Role: {workspace.role}
            </span>
          </div>
        </header>

        <section className="grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
          <div className="dashboard-enter rounded-[2rem] border border-white/10 bg-[#08131f]/92 p-7 [animation-delay:100ms]">
            <div className="flex flex-col gap-4 border-b border-white/10 pb-5 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-slate-500">
                  Workspace pulse
                </p>
                <h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-white">
                  {workspace.userName}
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-400">
                  {workspace.note}
                </p>
              </div>
              <div className="grid gap-2 text-sm text-slate-300">
                <div className="flex justify-between gap-8">
                  <span className="text-slate-500">Workspace slug</span>
                  <span>{workspace.organizationSlug}</span>
                </div>
                <div className="flex justify-between gap-8">
                  <span className="text-slate-500">Creator status</span>
                  <span>{workspace.creatorStatus}</span>
                </div>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-4">
              {[
                {
                  label: "Total listings",
                  value: `${workspace.summary.total}`,
                },
                {
                  label: "Published",
                  value: `${workspace.summary.published}`,
                },
                {
                  label: "Draft",
                  value: `${workspace.summary.draft}`,
                },
                {
                  label: "Paused",
                  value: `${workspace.summary.paused}`,
                },
              ].map((item) => (
                <div key={item.label} className="border-l border-white/10 pl-4 first:border-l-0 first:pl-0">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                    {item.label}
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-white">{item.value}</p>
                </div>
              ))}
            </div>
          </div>

          <aside className="dashboard-enter rounded-[2rem] border border-white/10 bg-[#121a24]/92 p-7 [animation-delay:180ms]">
            <p className="text-xs uppercase tracking-[0.28em] text-[#ffbf74]">
              Activation rail
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-white">
              What has to go live next
            </h2>
            <div className="mt-6 grid gap-4">
              {activationChecklist.map((item, index) => (
                <div key={item} className="flex gap-4 border-l border-white/10 pl-4">
                  <span className="text-sm text-[#ffbf74]">0{index + 1}</span>
                  <p className="text-sm leading-7 text-slate-300">{item}</p>
                </div>
              ))}
            </div>
            <div className="mt-6">
              <Link
                href="/ops"
                className="inline-flex rounded-full border border-[#ffbf74]/30 bg-[#ffbf74]/10 px-4 py-2 text-sm text-[#ffbf74] transition hover:bg-[#ffbf74]/16"
              >
                Open admin queue
              </Link>
            </div>
          </aside>
        </section>

        <section className="dashboard-enter rounded-[2rem] border border-white/10 bg-[#09111b]/94 p-7 [animation-delay:240ms]">
          <div className="flex flex-col gap-4 border-b border-white/10 pb-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs uppercase tracking-[0.28em] text-[#8ef2de]">
                Campaign board
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">
                Demand-side orchestration for your active workspace
              </h2>
              <p className="mt-3 text-sm leading-7 text-slate-400">
                {campaigns.note}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <Link
                href="/campaigns/new"
                className="rounded-full border border-[#8ef2de]/30 bg-[#8ef2de]/10 px-4 py-2 text-[#8ef2de] transition hover:bg-[#8ef2de]/16"
              >
                Build new campaign
              </Link>
              <span className="rounded-full border border-white/10 px-3 py-1 text-slate-300">
                {campaigns.organizationName}
              </span>
              <span className="rounded-full border border-[#ffbf74]/20 bg-[#ffbf74]/10 px-3 py-1 text-[#ffbf74]">
                {campaigns.viewerRole}
              </span>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-6">
            {[
              { label: "Total", value: `${campaigns.summary.total}` },
              { label: "Draft", value: `${campaigns.summary.draft}` },
              { label: "Active", value: `${campaigns.summary.active}` },
              { label: "In review", value: `${campaigns.summary.inReview}` },
              { label: "Completed", value: `${campaigns.summary.completed}` },
              { label: "Canceled", value: `${campaigns.summary.canceled}` },
            ].map((item) => (
              <div key={item.label} className="border-l border-white/10 pl-4 first:border-l-0 first:pl-0">
                <p className="text-xs uppercase tracking-[0.22em] text-slate-500">
                  {item.label}
                </p>
                <p className="mt-2 text-2xl font-semibold text-white">{item.value}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-2">
            {campaigns.items.map((campaign) => (
              <Link
                key={campaign.id}
                href={`/campaigns/${campaign.slug}`}
                className="group rounded-[1.6rem] border border-white/10 bg-white/[0.03] p-5 transition duration-300 hover:-translate-y-1 hover:border-[#8ef2de]/30"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="max-w-xl">
                    <p className="text-lg font-medium text-white transition group-hover:text-[#8ef2de]">
                      {campaign.title}
                    </p>
                    <p className="mt-2 text-sm leading-7 text-slate-400">
                      {campaign.objective}
                    </p>
                  </div>
                  <span className="rounded-full border border-white/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-slate-300">
                    {formatCampaignStatus(campaign.status)}
                  </span>
                </div>

                <div className="mt-5 grid gap-3 text-sm text-slate-300 md:grid-cols-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                      Budget
                    </p>
                    <p className="mt-2 text-white">
                      {formatCurrency(campaign.budget, campaign.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                      Targets
                    </p>
                    <p className="mt-2 text-white">{campaign.targetCount}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                      Approved
                    </p>
                    <p className="mt-2 text-white">{campaign.approvedTargets}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                      Window
                    </p>
                    <p className="mt-2 text-white">
                      {formatCampaignWindow(campaign.startsAt, campaign.endsAt)}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="dashboard-enter rounded-[2rem] border border-white/10 bg-[#0b1521]/92 p-7 [animation-delay:320ms]">
            <div className="flex items-end justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-slate-500">
                  Managed listings
                </p>
                <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-white">
                  Supply controlled by your active workspace
                </h2>
              </div>
              <span className="text-sm text-slate-500">
                {workspace.listings.length} visible rows
              </span>
            </div>

            <div className="mt-3 divide-y divide-white/8">
              {workspace.listings.map((listing) => (
                <article
                  key={listing.id}
                  className="group grid gap-4 py-5 transition duration-300 hover:translate-x-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-lg font-medium text-white transition group-hover:text-[#8ef2de]">
                        {listing.title}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {formatListingType(listing.type)} / updated {formatRelativeDate(listing.updatedAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <span className="rounded-full border border-white/10 px-3 py-1 text-slate-300">
                        {listing.status}
                      </span>
                      <span className="text-[#ffbf74]">
                        {formatCurrency(listing.basePrice, listing.currency)}
                      </span>
                    </div>
                  </div>
                  <p className="max-w-3xl text-sm leading-7 text-slate-400">
                    {listing.summary}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-xs uppercase tracking-[0.18em] text-slate-500">
                    <span>{listing.packageCount} packages</span>
                    <span>
                      {listing.creatorAttached ? "Creator attached" : "Org-led listing"}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="dashboard-enter rounded-[2rem] border border-white/10 bg-[#121b29]/92 p-7 [animation-delay:400ms]">
            <div className="flex items-end justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-slate-500">
                  Market depth
                </p>
                <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-white">
                  Public catalog snapshot
                </h2>
              </div>
              <span className="text-sm text-slate-500">{catalog.length} visible listings</span>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {marketStats.map((stat) => (
                <div key={stat.label} className="border-l border-white/10 pl-4 first:border-l-0 first:pl-0">
                  <p className="text-xs uppercase tracking-[0.22em] text-slate-500">
                    {stat.label}
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-white">{stat.value}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{stat.detail}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 divide-y divide-white/8">
              {catalog.map((listing) => (
                <Link
                  key={listing.id}
                  href={`/marketplace/${listing.slug}`}
                  className="group grid gap-4 py-5 transition duration-300 hover:translate-x-1"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-lg font-medium text-white transition group-hover:text-[#8ef2de]">
                        {listing.title}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {listing.organization.name} / {formatListingType(listing.type)}
                      </p>
                    </div>
                    <span className="text-sm text-[#ffbf74]">
                      {formatCurrency(listing.basePrice, listing.currency)}
                    </span>
                  </div>
                  <p className="max-w-2xl text-sm leading-7 text-slate-400">
                    {listing.summary}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-xs uppercase tracking-[0.18em] text-slate-500">
                    <span>{listing.packageCount} packages</span>
                    <span>
                      {listing.creator?.handle
                        ? `Creator ${listing.creator.handle}`
                        : "Organization-run"}
                    </span>
                    <span>Updated {formatRelativeDate(listing.updatedAt)}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
