import { JournalAuth } from "@/components/journal-auth";

export default async function Page({ searchParams }: { searchParams: Promise<{ redirect_url?: string | string[] }> }) {
  return <JournalAuth mode="sign-in" destination={(await searchParams).redirect_url} />;
}
