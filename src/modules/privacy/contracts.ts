import { z } from "zod";

export const LEGAL_VERSION = "2026-11-27";
export const PRIVACY_COOKIE = "vj_privacy";
export const FUNCTIONAL_COOKIE = "vj_functional";
export const COOKIE_MAX_AGE = 180 * 24 * 60 * 60;
export const THEME_STORAGE_KEY = "villamoros-journal:theme:v1";
export const legalPaths = {
  es: { terms: "/es/terminos", privacy: "/es/privacidad", cookies: "/es/cookies" },
  en: { terms: "/en/terms", privacy: "/en/privacy", cookies: "/en/cookies" },
} as const;

const locale = z.enum(["es", "en"]);
export type LegalLocale = z.infer<typeof locale>;
export type CookieDecision = "functional" | "essential";
export const privacyCommand = z.discriminatedUnion("scope", [
  z.strictObject({ scope: z.literal("cookies"), decision: z.enum(["functional", "essential"]), surface: z.enum(["banner", "preferences"]), locale, version: z.literal(LEGAL_VERSION) }),
  z.strictObject({ scope: z.literal("account"), terms: z.literal(true), authorize: z.literal(true), surface: z.literal("account-form"), locale, version: z.literal(LEGAL_VERSION) }),
]);
export type PrivacyCommand = z.output<typeof privacyCommand>;

export function localRedirect(value: string | string[] | undefined) {
  const fallback = "/es/mi-espacio/biblioteca";
  if (typeof value !== "string" || !value.startsWith("/") || /^\/[\\/]/.test(value) || /[\\\r\n]/.test(value)) return fallback;
  const url = new URL(value, "https://journal.invalid");
  if (url.origin !== "https://journal.invalid" || /^\/(?:sign-in|sign-up|api|cuenta\/autorizar)(?:\/|$)/.test(url.pathname)) return fallback;
  return url.pathname + url.search + url.hash;
}

export function accountAuthorizationHref(path: string) {
  return `/cuenta/autorizar?${new URLSearchParams({ redirect_url: path })}`;
}
