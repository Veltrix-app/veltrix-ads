import {
  getServerSessionAuthHeaders,
  requireAppSession,
} from "@/lib/auth/server-auth";
import { getOperationsOverview } from "@/lib/veltrix-data";
import { OpsConsole } from "./ops-console";

export default async function OpsPage() {
  await requireAppSession();
  const authHeaders = await getServerSessionAuthHeaders();
  const overview = await getOperationsOverview(authHeaders);

  return <OpsConsole initialOverview={overview} />;
}
