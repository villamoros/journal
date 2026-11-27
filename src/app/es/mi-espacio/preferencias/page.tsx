import { ReaderDashboard } from "@/components/reader-dashboard";

export const metadata = { title: "Preferencias — Villamoros Journal" };

export default function Page() {
  return <ReaderDashboard locale="es" section="preferences" />;
}
