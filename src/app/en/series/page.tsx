import { EditorialCatalogPage } from "@/components/editorial-catalog-page";

export const metadata = { title: "Academic series — Villamoros Journal" };

export default function Page() {
  return <EditorialCatalogPage locale="en" kind="series" />;
}
