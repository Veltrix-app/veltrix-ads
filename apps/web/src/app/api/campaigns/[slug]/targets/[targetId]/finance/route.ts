import { forwardCampaignMutation } from "../../../../proxy";

type RouteContext = {
  params: Promise<{
    slug: string;
    targetId: string;
  }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const { slug, targetId } = await context.params;

  return forwardCampaignMutation(request, {
    path: `/campaigns/${encodeURIComponent(slug)}/targets/${encodeURIComponent(targetId)}/finance`,
    method: "PATCH",
    missingConfigMessage:
      "VELTRIX_ADS_DEMO_USER_EMAIL is not configured, so finance actions cannot be sent yet.",
    unavailableMessage:
      "The finance console could not reach the API. Check that apps/api is running and try again.",
    fallbackErrorMessage: "Finance action failed.",
  });
}
