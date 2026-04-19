import { forwardCampaignMutation } from "../../../../../proxy";

type RouteContext = {
  params: Promise<{
    slug: string;
    submissionId: string;
    proofId: string;
  }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const { slug, submissionId, proofId } = await context.params;

  return forwardCampaignMutation(request, {
    path: `/campaigns/${encodeURIComponent(slug)}/submissions/${encodeURIComponent(submissionId)}/proofs/${encodeURIComponent(proofId)}`,
    method: "PATCH",
    missingConfigMessage:
      "VELTRIX_ADS_DEMO_USER_EMAIL is not configured, so proof reviews cannot be sent yet.",
    unavailableMessage:
      "The proof review console could not reach the API. Check that apps/api is running and try again.",
    fallbackErrorMessage: "Proof review failed.",
  });
}
