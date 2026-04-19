import { forwardCampaignMutation } from "../../proxy";

type RouteContext = {
  params: Promise<{
    slug: string;
  }>;
};

export async function POST(request: Request, context: RouteContext) {
  const { slug } = await context.params;

  return forwardCampaignMutation(request, {
    path: `/campaigns/${encodeURIComponent(slug)}/submissions`,
    method: "POST",
    missingConfigMessage:
      "VELTRIX_ADS_DEMO_USER_EMAIL is not configured, so submissions cannot be sent yet.",
    unavailableMessage:
      "The submission console could not reach the API. Check that apps/api is running and try again.",
    fallbackErrorMessage: "Submission creation failed.",
  });
}
