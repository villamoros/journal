import { CommunityThreadPage } from "@/components/community-thread-page";

export const metadata = { title: "Conversación — Villamoros Journal" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CommunityThreadPage locale="es" id={(await params).id} />;
}
