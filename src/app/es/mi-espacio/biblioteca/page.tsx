import { ReaderDashboard } from "@/components/reader-dashboard";

export const metadata = { title: "Mi biblioteca — Villamoros Journal" };

export default function Page() {
  return <ReaderDashboard locale="es" section="library" />;
}
