import { z } from "zod";

const nonEmpty = z.string().trim().min(1);
const optionalUrl = z.union([z.url(), z.literal("")]).optional();

const serverEnvSchema = z.object({
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_URL: optionalUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  CLERK_SECRET_KEY: z.string().optional(),
  CLERK_WEBHOOK_SIGNING_SECRET: z.string().optional(),
  CLERK_WEBHOOK_SECRET: z.string().optional(),
  OWNER_CLERK_USER_ID: z.string().optional(),
  SUPABASE_SECRET_KEY: z.string().optional(),
  HYGRAPH_CONTENT_API_URL: optionalUrl,
  HYGRAPH_MANAGEMENT_API_URL: optionalUrl,
  HYGRAPH_CONTENT_API_TOKEN: z.string().optional(),
  HYGRAPH_MANAGEMENT_API_TOKEN: z.string().optional(),
  HYGRAPH_WEBHOOK_SECRET: z.string().optional(),
  BREVO_API_KEY: z.string().optional(),
  BREVO_WEBHOOK_SECRET: z.string().optional(),
  APP_TIMEZONE: z.string().default("America/Bogota"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
type EnvironmentSource = Record<string, string | undefined>;

export function readServerEnv(source: EnvironmentSource = process.env): ServerEnv {
  return serverEnvSchema.parse(source);
}

const integrationRequirements = {
  clerk: [
    "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
    "CLERK_SECRET_KEY",
    "OWNER_CLERK_USER_ID",
  ],
  supabase: [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SECRET_KEY",
  ],
  hygraph: ["HYGRAPH_CONTENT_API_URL"],
  brevo: ["BREVO_API_KEY", "BREVO_WEBHOOK_SECRET"],
} as const;

export type IntegrationName = keyof typeof integrationRequirements;

export type IntegrationStatus = Record<
  IntegrationName,
  { configured: boolean; missing: string[] }
>;

export function getIntegrationStatus(source: EnvironmentSource = process.env): IntegrationStatus {
  const env = readServerEnv(source);

  return Object.fromEntries(
    Object.entries(integrationRequirements).map(([name, keys]) => {
      const missing: string[] = keys.filter((key) => !nonEmpty.safeParse(env[key as keyof ServerEnv]).success);
      if (name === "clerk" && !nonEmpty.safeParse(env.CLERK_WEBHOOK_SIGNING_SECRET || env.CLERK_WEBHOOK_SECRET).success) missing.push("CLERK_WEBHOOK_SIGNING_SECRET");
      return [name, { configured: missing.length === 0, missing }];
    }),
  ) as IntegrationStatus;
}

export function getClerkWebhookSigningSecret(source: EnvironmentSource = process.env) {
  const env = readServerEnv(source);
  return env.CLERK_WEBHOOK_SIGNING_SECRET || env.CLERK_WEBHOOK_SECRET;
}
