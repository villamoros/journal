import { EditorialHome } from "@/components/editorial-home";
import { journalHomeAlternates } from "@/shared/config/site-url";

export const metadata = {
  title: "Villamoros Journal — Ideas, sistemas y tecnología",
  alternates: journalHomeAlternates("es"),
};

export default function Page() {
  return <EditorialHome locale="es" />;
}
