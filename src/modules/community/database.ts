import "server-only";

import { postgres } from "@/shared/db/postgres";
import { createCommunityRepository } from "./repository";

export function communityRepository() {
  return createCommunityRepository(postgres());
}
