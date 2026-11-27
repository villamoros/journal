import { ReaderDashboard } from "@/components/reader-dashboard";

export const metadata = { title: "Mis comentarios — Villamoros Journal" };

export default function Page() {
  return <ReaderDashboard locale="es" section="comments" />;
}
