import Link from "next/link";
import { CampaignBuilder } from "./campaign-builder";
import {
  getServerSessionAuthHeaders,
  requireAppSession,
} from "@/lib/auth/server-auth";
import { getCampaignBuilderData } from "@/lib/veltrix-data";

export default async function NewCampaignPage() {
  await requireAppSession();
  const authHeaders = await getServerSessionAuthHeaders();
  const builderData = await getCampaignBuilderData(authHeaders);

  return (
    <main className="min-h-screen overflow-hidden px-6 py-6 sm:px-10">
      <div className="ambient-grid pointer-events-none fixed inset-0 opacity-70" />
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header className="dashboard-enter flex flex-col gap-5 border-b border-white/10 pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-[0.34em] text-[#8ef2de]">
              Veltrix Ads / Builder
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-[-0.05em] text-white sm:text-5xl">
              Create a real campaign from live marketplace supply
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-400">
              This is the first true operator interface for the demand side: brief it, assemble
              the creator mix, and push the payload straight into the campaign service.
            </p>
          </div>

          <Link
            href="/"
            className="rounded-full border border-white/10 px-5 py-3 text-sm text-slate-300 transition hover:border-[#8ef2de]/30 hover:text-white"
          >
            Back to workspace
          </Link>
        </header>

        <CampaignBuilder {...builderData} />
      </div>
    </main>
  );
}
