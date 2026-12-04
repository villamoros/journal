import { EditorialHome } from "@/components/editorial-home";
import { journalPathAlternates } from "@/shared/config/site-url";

export const metadata = {
  title: "Villamoros Journal — Ideas, sistemas y tecnología",
  alternates: journalPathAlternates("es"),
};

export default function Page() {
  return <EditorialHome locale="es" />;
}
