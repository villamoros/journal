import { EditorialSeriesPage, seriesMetadata, type EditorialSeriesProps } from "@/components/editorial-series-page";

export async function generateMetadata({ params }: EditorialSeriesProps) {
  return seriesMetadata("en", (await params).slug);
}

export default async function Page({ params }: EditorialSeriesProps) {
  return <EditorialSeriesPage locale="en" slug={(await params).slug} />;
}
