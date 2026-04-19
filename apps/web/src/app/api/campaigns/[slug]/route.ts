import { forwardCampaignMutation } from "../proxy";

type RouteContext = {
  params: Promise<{
    slug: string;
  }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const { slug } = await context.params;

  return forwardCampaignMutation(request, {
    path: `/campaigns/${encodeURIComponent(slug)}`,
    method: "PATCH",
    missingConfigMessage:
      "VELTRIX_ADS_DEMO_USER_EMAIL is not configured, so campaigns cannot be updated yet.",
    unavailableMessage:
      "The campaign editor could not reach the API. Check that apps/api is running and try again.",
    fallbackErrorMessage: "Campaign update failed.",
  });
}
