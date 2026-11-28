import { unstable_rethrow } from "next/navigation";

import { AuthenticationRequiredError, OwnerAccessRequiredError, requireOwner } from "@/modules/identity/auth/owner";

export async function GET() {
  let studio = false;
  try {
    await requireOwner();
    studio = true;
  } catch (error) {
    unstable_rethrow(error);
    if (!(error instanceof AuthenticationRequiredError || error instanceof OwnerAccessRequiredError)) throw error;
  }

  return Response.json({ studio }, { headers: { "cache-control": "private, no-store" } });
}
