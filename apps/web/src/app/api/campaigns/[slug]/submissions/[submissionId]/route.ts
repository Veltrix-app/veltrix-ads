import { forwardCampaignMutation } from "../../../proxy";

type RouteContext = {
  params: Promise<{
    slug: string;
    submissionId: string;
  }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const { slug, submissionId } = await context.params;

  return forwardCampaignMutation(request, {
    path: `/campaigns/${encodeURIComponent(slug)}/submissions/${encodeURIComponent(submissionId)}`,
    method: "PATCH",
    missingConfigMessage:
      "VELTRIX_ADS_DEMO_USER_EMAIL is not configured, so submission reviews cannot be sent yet.",
    unavailableMessage:
      "The submission review console could not reach the API. Check that apps/api is running and try again.",
    fallbackErrorMessage: "Submission review failed.",
  });
}
