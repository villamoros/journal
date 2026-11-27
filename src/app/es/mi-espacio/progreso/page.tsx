import { ReaderDashboard } from "@/components/reader-dashboard";

export const metadata = { title: "Progreso de lectura — Villamoros Journal" };

export default function Page() {
  return <ReaderDashboard locale="es" section="progress" />;
}
