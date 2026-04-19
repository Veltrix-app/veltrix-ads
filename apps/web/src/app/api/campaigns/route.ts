import { forwardCampaignMutation } from "./proxy";

export async function POST(request: Request) {
  return forwardCampaignMutation(request, {
    path: "/campaigns",
    method: "POST",
    missingConfigMessage:
      "VELTRIX_ADS_DEMO_USER_EMAIL is not configured, so the builder cannot submit yet.",
    unavailableMessage:
      "The campaign builder could not reach the API. Check that apps/api is running and try again.",
    fallbackErrorMessage: "Campaign creation failed.",
  });
}
