import { ReaderDashboard } from "@/components/reader-dashboard";

export const metadata = { title: "My library — Villamoros Journal" };

export default function Page() {
  return <ReaderDashboard locale="en" section="library" />;
}
