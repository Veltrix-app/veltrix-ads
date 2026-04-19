import { notFound } from "next/navigation";
import {
  getServerSessionAuthHeaders,
  requireAppSession,
} from "@/lib/auth/server-auth";
import { getCampaign } from "@/lib/veltrix-data";
import { CampaignOperations } from "./campaign-operations";

type PageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export default async function CampaignDetailPage({ params }: PageProps) {
  await requireAppSession();
  const authHeaders = await getServerSessionAuthHeaders();
  const { slug } = await params;
  const campaign = await getCampaign(slug, authHeaders);

  if (!campaign) {
    notFound();
  }

  return <CampaignOperations campaign={campaign} />;
}
