import { catalogMetadata, EditorialCatalogPage, type CatalogPageProps } from "@/components/editorial-catalog-page";

export async function generateMetadata({ searchParams }: CatalogPageProps) {
  return catalogMetadata("es", "Disciplinas", "/disciplinas", (await searchParams).page);
}

export default function Page({ searchParams }: CatalogPageProps) {
  return <EditorialCatalogPage locale="es" kind="disciplines" searchParams={searchParams} />;
}
