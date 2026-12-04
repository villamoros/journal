import { EditorialSeriesPage, seriesMetadata, type EditorialSeriesProps } from "@/components/editorial-series-page";

export async function generateMetadata({ params }: EditorialSeriesProps) {
  return seriesMetadata("es", (await params).slug);
}

export default async function Page({ params }: EditorialSeriesProps) {
  return <EditorialSeriesPage locale="es" slug={(await params).slug} />;
}
