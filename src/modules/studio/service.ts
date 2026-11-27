import "server-only";

import { cache } from "react";
import { notFound, unstable_rethrow } from "next/navigation";

import { AuthenticationRequiredError, OwnerAccessRequiredError, requireOwner } from "@/modules/identity/auth/owner";
import { executeHygraphQuery } from "@/shared/graphql/hygraph";
import { createStudioRepository } from "./repository";
import { StudioError } from "./contracts";

export const requireStudioPageOwner = cache(async () => {
  try {
    return await requireOwner();
  } catch (error) {
    if (error instanceof AuthenticationRequiredError || error instanceof OwnerAccessRequiredError) notFound();
    throw error;
  }
});

export function studioAccess() {
  const write = Boolean(process.env.HYGRAPH_STUDIO_API_TOKEN?.trim());
  const preview = Boolean(process.env.HYGRAPH_PREVIEW_API_TOKEN?.trim());
  return { write, preview, drafts: write || preview };
}

export function studioRepository(writeRequired = false) {
  const access = studioAccess();
  if (writeRequired && !access.write) throw new StudioError(503, "write_not_configured");
  const options = access.write ? { studio: true } : access.preview ? { preview: true } : undefined;
  return createStudioRepository((query, variables) => executeHygraphQuery(query, variables, options));
}

export async function loadStudioData<T>(load: () => Promise<T>) {
  try {
    return { available: true, data: await load() } as const;
  } catch (error) {
    unstable_rethrow(error);
    return { available: false } as const;
  }
}
