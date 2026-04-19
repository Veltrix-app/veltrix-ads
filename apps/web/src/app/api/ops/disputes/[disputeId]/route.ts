import { forwardOpsMutation } from "../../proxy";

type RouteContext = {
  params: Promise<{
    disputeId: string;
  }>;
};

export async function PATCH(request: Request, { params }: RouteContext) {
  const { disputeId } = await params;

  return forwardOpsMutation(request, {
    path: `/ops/disputes/${disputeId}`,
    method: "PATCH",
    missingConfigMessage:
      "Set VELTRIX_ADS_DEMO_USER_EMAIL before resolving disputes from the local ops console.",
    unavailableMessage:
      "Veltrix Ads API is unavailable, so the ops queue could not apply the dispute action.",
    fallbackErrorMessage: "Unable to update the dispute from the ops console.",
  });
}
