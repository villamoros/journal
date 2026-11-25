import type { Metadata } from "next";

import { AccountSidebar } from "@/components/account-sidebar";
import { HomeHeader } from "@/components/home-header";
import { PreferencesDashboard } from "@/components/preferences-dashboard";

export const metadata: Metadata = { title: "Preferencias — Villamoros Journal", description: "Preferencias de perfil, lectura, notificaciones y privacidad." };

export default function PreferencesPage() {
  return <><HomeHeader /><main className="account-page preferences-account-page"><div className="side-index account-side-index" aria-hidden="true"><span>Mi espacio</span><i /></div><div className="account-layout page-shell"><AccountSidebar quote="Personaliza tu experiencia de lectura y haz del Journal un espacio realmente tuyo." /><PreferencesDashboard /></div></main></>;
}
