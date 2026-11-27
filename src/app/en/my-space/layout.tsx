import { ReaderLayout } from "@/components/reader-layout";

export const metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ReaderLayout locale="en">{children}</ReaderLayout>;
}
