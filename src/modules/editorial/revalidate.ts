import { revalidatePath, revalidateTag } from "next/cache";
import { publicHygraphCacheTag } from "@/shared/graphql/hygraph";

export function revalidateEditorialPublicPages() {
  revalidateTag(publicHygraphCacheTag, { expire: 0 });
  for (const locale of ["es", "en"]) {
    for (const path of ["", "/articulos", "/disciplinas", "/series", "/rss.xml"]) revalidatePath(`/${locale}${path}`);
    revalidatePath(`/${locale}/articulos/[slug]`, "page");
    revalidatePath(`/${locale}/series/[slug]`, "page");
  }
  revalidatePath("/sitemap.xml");
}
