import { ReaderDashboard } from "@/components/reader-dashboard";

export const metadata = { title: "Reading progress — Villamoros Journal" };

export default function Page() {
  return <ReaderDashboard locale="en" section="progress" />;
}
