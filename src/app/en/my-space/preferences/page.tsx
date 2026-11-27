import { ReaderDashboard } from "@/components/reader-dashboard";

export const metadata = { title: "Preferences — Villamoros Journal" };

export default function Page() {
  return <ReaderDashboard locale="en" section="preferences" />;
}
