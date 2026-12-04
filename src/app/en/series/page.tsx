import { catalogMetadata, EditorialCatalogPage, type CatalogPageProps } from "@/components/editorial-catalog-page";

export async function generateMetadata({ searchParams }: CatalogPageProps) {
  return catalogMetadata("en", "Academic series", "/series", (await searchParams).page);
}

export default function Page({ searchParams }: CatalogPageProps) {
  return <EditorialCatalogPage locale="en" kind="series" searchParams={searchParams} />;
}
