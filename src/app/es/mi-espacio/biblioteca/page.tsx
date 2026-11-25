import type { Metadata } from "next";

import { AccountSidebar } from "@/components/account-sidebar";
import { HomeHeader } from "@/components/home-header";
import { LibraryDashboard } from "@/components/library-dashboard";

export const metadata: Metadata = {
  title: "Mi biblioteca — Villamoros Journal",
  description: "Lecturas guardadas, progreso y participación personal en Villamoros Journal.",
};

export default function LibraryPage() {
  return (
    <>
      <HomeHeader />
      <main className="account-page">
        <div className="side-index account-side-index" aria-hidden="true"><span>Mi espacio</span><i /></div>
        <div className="account-layout page-shell">
          <AccountSidebar />
          <LibraryDashboard />
        </div>
      </main>
    </>
  );
}
