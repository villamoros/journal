import "server-only";

import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { executeHygraphQuery } from "@/shared/graphql/hygraph";
import { readConnection } from "@/shared/graphql/read-connection";
import { parseArticleSlug, type ArticleLocale } from "./article-contract";
import type { GraphqlExecutor } from "./article-repository";
import { catalogEntry, catalogEntryFields, editorialOrder } from "./editorial-catalog";

const cmsLocales = { es: "es_CO", en: "en" } as const;
const slugSchema = catalogEntry.shape.slug;
const parent = z.object({ id: z.string().min(1) }).nullish();
const ordered = z.object({ id: z.string().min(1), title: z.string(), order: z.number().nullish() });
const series = catalogEntry.extend({
  seriesId: z.string().nullish(),
  locale: z.string(),
  localizations: z.array(z.object({ locale: z.string(), slug: slugSchema })).default([]),
});
const volume = ordered.extend({ label: z.string().nullish() });
const part = ordered.extend({ seriesVolume: parent });
const chapter = ordered.extend({ slug: slugSchema, seriesPart: parent, summary: z.string().nullish() });
const edition = ordered.omit({ order: true }).extend({
  slug: slugSchema, routeKey: z.string(), language: z.string(), seriesPosition: z.number().nullish(),
  readingMinutes: z.number().nullish(), seriesChapter: parent,
});

export type SeriesDetail = NonNullable<Awaited<ReturnType<typeof readEditorialSeries>>>;
export const seriesPath = (locale: ArticleLocale, slug: string) => `/${locale}/series/${slug}`;

export async function readEditorialSeries(locale: ArticleLocale, slug: string, execute: GraphqlExecutor) {
  const language = cmsLocales[locale];
  const { serie } = z.object({ serie: series.nullable() }).parse(await execute(`query PublicSerie($slug: String!) {
    serie(where: { slug: $slug }, stage: PUBLISHED, locales: [${language}]) {
      ${catalogEntryFields} seriesId locale localizations(includeCurrent: false) { locale slug }
    }
  }`, { slug }));
  if (!serie || serie.locale !== language || serie.slug !== slug) return null;

  const scope = { serie: { id: serie.id } };
  const volumeScope = { seriesVolume: scope };
  const partScope = { seriesPart: volumeScope };
  const [volumes, parts, chapters, articles] = await Promise.all([
    collection("seriesVolumes", "SeriesVolumeWhereInput", "id title label order", volume, scope),
    collection("seriesParts", "SeriesPartWhereInput", "id title order seriesVolume { id }", part, volumeScope),
    collection("seriesChapters", "SeriesChapterWhereInput", "id slug title summary order seriesPart { id }", chapter, partScope),
    collection("articleEditions", "ArticleEditionWhereInput",
      "id slug routeKey title language seriesPosition readingMinutes: readIngMinutes seriesChapter { id }", edition,
      { language: locale, OR: [scope, { seriesChapter: partScope }] }),
  ]);
  const orderMap = <T extends { id: string; order?: number | null }>(items: T[]) => new Map(items.sort(editorialOrder).map((item, index) => [item.id, { item, index }]));
  const volumeMap = orderMap(volumes);
  const partMap = orderMap(parts);
  const chapterPath = (value: z.infer<typeof chapter>) => {
    const group = partMap.get(value.seriesPart?.id ?? "");
    const book = volumeMap.get(group?.item.seriesVolume?.id ?? "");
    return { group, book };
  };
  const span = Number.MAX_SAFE_INTEGER;
  const entries = articles.filter((item) => item.language.toLowerCase() === locale && item.routeKey === `${locale}/${item.slug}`)
    .sort((a, b) => editorialOrder({ id: a.id, order: a.seriesPosition }, { id: b.id, order: b.seriesPosition }));
  const orderedChapters = chapters.map((value) => {
    const { group, book } = chapterPath(value);
    return { ...value, part: group?.item, volume: book?.item, partIndex: group?.index ?? span, volumeIndex: book?.index ?? span };
  }).sort((a, b) => a.volumeIndex - b.volumeIndex || a.partIndex - b.partIndex || editorialOrder(a, b));
  const knownChapters = new Set(orderedChapters.map(({ id }) => id));
  const byChapter = new Map<string, typeof entries>();
  const unassigned: typeof entries = [];
  for (const entry of entries) {
    const id = entry.seriesChapter?.id;
    if (!id || !knownChapters.has(id)) {
      unassigned.push(entry);
      continue;
    }
    const group = byChapter.get(id) ?? [];
    group.push(entry);
    byChapter.set(id, group);
  }
  const other = cmsLocales[locale === "es" ? "en" : "es"];
  const sections = orderedChapters.map((value) => ({ ...value, articles: byChapter.get(value.id) ?? [] }));
  return {
    ...serie, translationSlug: serie.localizations.find((item) => item.locale === other)?.slug,
    chapters: sections, unassigned, readingOrder: [...sections.flatMap((item) => item.articles), ...unassigned],
  };

  function collection<T extends { id: string }>(model: string, input: string, fields: string, item: z.ZodType<T>, where: object) {
    return readConnection(async (after) => {
      const data = await execute(`query SeriesReadingOrder($where: ${input}!, $after: String) {
        entries: ${model}Connection(stage: PUBLISHED, locales: [${language}], first: 50, after: $after, orderBy: id_ASC, where: $where) {
          pageInfo { hasNextPage endCursor } edges { node { ${fields} } }
        }
      }`, { where, after });
      return z.object({ entries: z.unknown() }).parse(data).entries;
    }, item);
  }
}

const published: GraphqlExecutor = (query, variables) => executeHygraphQuery(query, variables, { revalidate: 60 });

export const loadEditorialSeries = cache(async (locale: ArticleLocale, slug: string) => {
  try {
    if (parseArticleSlug(slug) !== slug) return { status: "missing" } as const;
  } catch {
    return { status: "missing" } as const;
  }
  try {
    const data = await readEditorialSeries(locale, slug, published);
    return data ? { status: "ready", data } as const : { status: "missing" } as const;
  } catch (error) {
    unstable_rethrow(error);
    return { status: "unavailable" } as const;
  }
});
