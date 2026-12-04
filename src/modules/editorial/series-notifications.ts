import "server-only";
import { setTimeout } from "node:timers/promises";
import { z } from "zod";
import { executeHygraphQuery } from "@/shared/graphql/hygraph";
import { notifySeriesRelease } from "@/modules/reader/notifications";
import { studioId } from "@/modules/studio/contracts";

const series = z.object({ seriesId: z.string().nullish(), slug: z.string() }).nullish();
const publication = z.object({ id: studioId, title: z.string(), language: z.string(), slug: z.string(), routeKey: z.string(),
  serie: series, seriesChapter: z.object({ seriesPart: z.object({ seriesVolume: z.object({ serie: series }).nullish() }).nullish() }).nullish() });

export async function announceSeriesPublication(id: string) {
  if (!studioId.safeParse(id).success) return;
  const read = async () => z.object({ articleEdition: publication.nullable() }).parse(await executeHygraphQuery(`
    query SeriesPublication($id: ID!) {
      articleEdition(where: { id: $id }, stage: PUBLISHED) {
        id title language slug routeKey serie { seriesId slug }
        seriesChapter { seriesPart { seriesVolume { serie { seriesId slug } } } }
      }
    }`, { id })).articleEdition;
  let article = await read();
  for (const delay of [350, 900]) {
    if (article) break;
    await setTimeout(delay);
    article = await read();
  }
  const related = article?.serie ?? article?.seriesChapter?.seriesPart?.seriesVolume?.serie;
  if (!article || !related) return;
  const locale = article.language.toLowerCase();
  if ((locale !== "es" && locale !== "en") || article.routeKey !== `${locale}/${article.slug}` || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug)) return;
  await notifySeriesRelease({ editionId: id, locale, seriesKey: related.seriesId || related.slug, title: article.title, href: `/${locale}/articulos/${article.slug}` });
}
