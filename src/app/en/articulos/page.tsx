import { EditorialArchivePage, type EditorialArchiveProps } from "@/components/editorial-archive-page";

export const metadata = {
  title: "Editorial archive — Villamoros Journal",
};

export default function Page({ searchParams }: EditorialArchiveProps) {
  return <EditorialArchivePage locale="en" searchParams={searchParams} />;
}
