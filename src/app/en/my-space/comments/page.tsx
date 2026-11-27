import { ReaderDashboard } from "@/components/reader-dashboard";

export const metadata = { title: "My comments — Villamoros Journal" };

export default function Page() {
  return <ReaderDashboard locale="en" section="comments" />;
}
