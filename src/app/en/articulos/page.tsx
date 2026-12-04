import { EditorialArchivePage, type EditorialArchiveProps } from "@/components/editorial-archive-page";
import { archiveMetadata } from "@/modules/editorial/articles/editorial-seo";

export async function generateMetadata({ searchParams }: EditorialArchiveProps) {
  return archiveMetadata("en", await searchParams);
}

export default function Page({ searchParams }: EditorialArchiveProps) {
  return <EditorialArchivePage locale="en" searchParams={searchParams} />;
}
