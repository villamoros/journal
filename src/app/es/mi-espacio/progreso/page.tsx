import type { Metadata } from "next";

import { AccountSidebar } from "@/components/account-sidebar";
import { HomeHeader } from "@/components/home-header";
import { ProgressDashboard } from "@/components/progress-dashboard";

export const metadata: Metadata = {
  title: "Progreso de lectura — Villamoros Journal",
  description: "Lecturas en curso, actividad semanal y metas personales en Villamoros Journal.",
};

export default function ProgressPage() {
  return (
    <>
      <HomeHeader />
      <main className="account-page progress-account-page">
        <div className="side-index account-side-index" aria-hidden="true"><span>Mi espacio</span><i /></div>
        <div className="account-layout page-shell">
          <AccountSidebar />
          <ProgressDashboard />
        </div>
      </main>
    </>
  );
}
