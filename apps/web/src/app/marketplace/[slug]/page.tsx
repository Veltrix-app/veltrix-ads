import Link from "next/link";
import { notFound } from "next/navigation";
import { getOptionalSession } from "@/lib/auth/server-auth";
import {
  formatCurrency,
  formatListingType,
  getMarketplaceListing,
} from "@/lib/veltrix-data";

type PageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export default async function ListingDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const [session, listing] = await Promise.all([
    getOptionalSession(),
    getMarketplaceListing(slug),
  ]);

  if (!listing) {
    notFound();
  }

  const backHref = session ? "/" : "/login";
  const backLabel = backHref === "/" ? "Back to workspace" : "Back to login";

  return (
    <main className="min-h-screen px-6 py-8 sm:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
        <div className="dashboard-enter flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.28em] text-[#8ef2de]">
              Listing detail
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">
              {listing.title}
            </h1>
          </div>
          <Link
            href={backHref}
            className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-300 transition hover:border-[#8ef2de]/40 hover:text-white"
          >
            {backLabel}
          </Link>
        </div>

        <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="dashboard-enter rounded-[1.8rem] border border-white/10 bg-[#091320]/92 p-7 [animation-delay:120ms]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-[#8ef2de]/20 bg-[#8ef2de]/10 px-3 py-1 text-xs uppercase tracking-[0.2em] text-[#8ef2de]">
                {formatListingType(listing.type)}
              </span>
              <span className="rounded-full border border-white/10 px-3 py-1 text-xs uppercase tracking-[0.2em] text-slate-300">
                {listing.status}
              </span>
            </div>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
              {listing.summary}
            </p>

            <div className="mt-8 grid gap-6 border-t border-white/10 pt-6 md:grid-cols-3">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                  Starting price
                </p>
                <p className="mt-2 text-2xl font-semibold text-white">
                  {formatCurrency(listing.basePrice, listing.currency)}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                  Organization
                </p>
                <p className="mt-2 text-lg text-white">{listing.organization.name}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                  Package count
                </p>
                <p className="mt-2 text-lg text-white">{listing.packages.length}</p>
              </div>
            </div>
          </div>

          <aside className="dashboard-enter rounded-[1.8rem] border border-white/10 bg-[#111827]/92 p-7 [animation-delay:220ms]">
            <p className="text-xs uppercase tracking-[0.28em] text-slate-500">
              Creator fit
            </p>
            {listing.creator ? (
              <div className="mt-5 space-y-4">
                <div>
                  <p className="text-xl font-medium text-white">
                    {listing.creator.displayName || listing.creator.handle}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-slate-400">
                    {listing.creator.bio}
                  </p>
                </div>
                <div className="grid gap-3 border-t border-white/10 pt-4 text-sm text-slate-300">
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Verification</span>
                    <span>{listing.creator.verificationStatus}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Response time</span>
                    <span>
                      {listing.creator.responseTimeHours
                        ? `${listing.creator.responseTimeHours}h`
                        : "Not set"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Avg engagement</span>
                    <span>
                      {listing.creator.averageEngagement
                        ? `${listing.creator.averageEngagement}%`
                        : "Not set"}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-5 text-sm leading-7 text-slate-400">
                This listing is currently organization-led rather than tied to a single creator profile.
              </p>
            )}
          </aside>
        </section>

        <section className="dashboard-enter rounded-[1.8rem] border border-white/10 bg-[#08131f]/92 p-7 [animation-delay:320ms]">
          <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <p className="text-xs uppercase tracking-[0.28em] text-[#ffbf74]">
                Packages
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-white">
                Deliverables and pricing
              </h2>
            </div>
          </div>

          <div className="mt-4 divide-y divide-white/8">
            {listing.packages.map((pkg) => (
              <article
                key={pkg.id}
                className="grid gap-4 py-5 md:grid-cols-[1.2fr_0.8fr]"
              >
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-lg font-medium text-white">{pkg.name}</p>
                    <span className="text-sm text-[#8ef2de]">
                      {formatCurrency(pkg.price, pkg.currency)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-7 text-slate-400">
                    {pkg.description}
                  </p>
                </div>
                <div className="grid gap-2 text-sm text-slate-300">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                    Deliverables
                  </p>
                  <ul className="grid gap-2">
                    {pkg.deliverables.map((deliverable) => (
                      <li key={deliverable} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#ffbf74]" />
                        <span>{deliverable}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="pt-2 text-xs uppercase tracking-[0.24em] text-slate-500">
                    Turnaround
                  </p>
                  <p>{pkg.turnaroundDays ? `${pkg.turnaroundDays} days` : "Not set"}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
