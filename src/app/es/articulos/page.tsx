import { EditorialArchivePage, type EditorialArchiveProps } from "@/components/editorial-archive-page";

export const metadata = {
  title: "Archivo editorial — Villamoros Journal",
};

export default function Page({ searchParams }: EditorialArchiveProps) {
  return <EditorialArchivePage locale="es" searchParams={searchParams} />;
}
