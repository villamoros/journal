import { unstable_rethrow } from "next/navigation";
import { AuthenticationRequiredError, OwnerAccessRequiredError, requireOwner } from "@/modules/identity/auth/owner";
import { readHealth } from "@/shared/observability/health";

export async function GET(): Promise<Response> {
  const headers = { "cache-control": "private, no-store" };
  try {
    await requireOwner();
    const health = await readHealth();
    return Response.json(health, { status: health.ready ? 200 : 503, headers });
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthenticationRequiredError) return Response.json({ error: "sign_in_required" }, { status: 401, headers });
    if (error instanceof OwnerAccessRequiredError) return Response.json({ error: "owner_required" }, { status: 403, headers });
    return Response.json({ error: "diagnostics_unavailable" }, { status: 503, headers });
  }
}
