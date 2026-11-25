import "server-only";

import { auth } from "@clerk/nextjs/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { readServerEnv } from "@/shared/config/env";

export async function getSupabaseForCurrentUser(): Promise<SupabaseClient> {
  const clerkAuth = await auth();
  if (!clerkAuth.userId) {
    throw new Error("Authentication is required");
  }

  const env = readServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Supabase public configuration is incomplete");
  }

  return createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      accessToken: async () => clerkAuth.getToken(),
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
