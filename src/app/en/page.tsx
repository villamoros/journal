import { EditorialHome } from "@/components/editorial-home";
import { journalHomeAlternates } from "@/shared/config/site-url";

export const metadata = {
  title: "Villamoros Journal — Ideas, systems and technology",
  description: "Essays on software architecture, engineering and AI, grounded in concrete projects and decisions.",
  alternates: journalHomeAlternates("en"),
};

export default function Page() {
  return <EditorialHome locale="en" />;
}
