import type { Metadata } from "next";

import { AccountSidebar } from "@/components/account-sidebar";
import { CommentsDashboard } from "@/components/comments-dashboard";
import { HomeHeader } from "@/components/home-header";

export const metadata: Metadata = { title: "Mis comentarios — Villamoros Journal", description: "Comentarios, respuestas y conversaciones de Juan Villamoros." };

export default function CommentsPage() {
  return <><HomeHeader /><main className="account-page"><div className="side-index account-side-index" aria-hidden="true"><span>Mi espacio</span><i /></div><div className="account-layout page-shell"><AccountSidebar quote="Las buenas conversaciones también construyen conocimiento." /><CommentsDashboard /></div></main></>;
}
