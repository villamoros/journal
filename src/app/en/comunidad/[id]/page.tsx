import { CommunityThreadPage } from "@/components/community-thread-page";

export const metadata = { title: "Discussion — Villamoros Journal" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CommunityThreadPage locale="en" id={(await params).id} />;
}
