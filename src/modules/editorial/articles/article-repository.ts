import { z } from "zod";

import type {
  ArticleDetail,
  ArticleListQuery,
  ArticleListResult,
  ArticleLocale,
  ArticleSummary,
} from "./article-contract";

export type GraphqlExecutor = (
  query: string,
  variables: Record<string, unknown>,
) => Promise<unknown>;

export type EditorialSchema = {
  fields: ReadonlySet<string>;
  languages: readonly string[];
  locales: readonly string[];
  textSectionReady: boolean;
  groupEditions: boolean;
  codeCaption: "caption" | "title";
  codeLanguage?: boolean;
};

const names = z.array(z.object({ name: z.string() }));
const shape = z.object({ fields: names });
const assetUrl = z.url({ protocol: /^https$/ });

export async function readEditorialSchema(execute: GraphqlExecutor): Promise<EditorialSchema> {
  const data = z.object({
    edition: shape,
    language: z.object({ enumValues: names }),
    locale: z.object({ enumValues: names }),
    section: shape.nullable(),
    group: shape.nullable(),
    code: shape.nullable(),
  }).parse(await execute(`query EditorialSchema {
    edition: __type(name: "ArticleEdition") { fields { name } }
    language: __type(name: "Language") { enumValues { name } }
    locale: __type(name: "Locale") { enumValues { name } }
    section: __type(name: "TextSection") { fields { name } }
    group: __type(name: "ArticleGroup") { fields { name } }
    code: __type(name: "CodeBlock") { fields { name } }
  }`, {}));
  const section = new Set(data.section?.fields.map(({ name }) => name));
  return {
    fields: new Set(data.edition.fields.map(({ name }) => name)),
    languages: data.language.enumValues.map(({ name }) => name),
    locales: data.locale.enumValues.map(({ name }) => name),
    textSectionReady: ["anchorId", "heading", "headingLevel", "content"].every((field) => section.has(field)),
    groupEditions: data.group?.fields.some(({ name }) => name === "editions") ?? false,
    codeCaption: data.code?.fields.some(({ name }) => name === "caption") ? "caption" : "title",
    ...(data.code?.fields.some(({ name }) => name === "language") && { codeLanguage: true }),
  };
}

const taxonomySchema = z.object({
  disciplineId: z.string().min(1).optional(),
  seriesId: z.string().min(1).optional(),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().min(1),
});

const articleSummarySchema = z.object({
  editionId: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(1),
  excerpt: z.string().nullable().optional(),
  coverAlt: z.string().nullable().optional(),
  coverAsset: z.object({ url: assetUrl }).nullable().optional(),
  socialAsset: z.object({ url: assetUrl }).nullish(),
  coverFigures: z.array(z.object({ asset: z.union([
    z.object({ url: assetUrl }), z.array(z.object({ url: assetUrl })),
  ]).nullish(), alt: z.string().nullish() })).default([]),
  readingMinutes: z.number().int().positive().nullable().optional(),
  publishedAt: z.iso.datetime({ offset: true }).nullish(),
  updatedAt: z.iso.datetime({ offset: true }),
  noIndex: z.boolean().nullish(),
  disciplines: z.array(taxonomySchema).default([]),
  discipline: taxonomySchema.nullable().optional(),
  series: taxonomySchema.nullable().optional(),
});

const articleListResponseSchema = z.object({
  articleEditions: z.array(articleSummarySchema),
  articleEditionsConnection: z.object({
    aggregate: z.object({ count: z.number().int().nonnegative() }),
  }),
});

const articleDetailResponseSchema = z.object({
  articleEdition: articleSummarySchema.nullable(),
});

const ARTICLE_SUMMARY_FIELDS = `
  editionId
  slug
  title
  excerpt
  coverAlt
  coverAsset { url }
  readingMinutes
  publishedAt
  updatedAt
  disciplines { disciplineId slug name }
  series { seriesId slug name }
`;

export const LIST_PUBLISHED_ARTICLES_QUERY = `
  query PublishedArticles(
    $first: Int!
    $skip: Int!
    $where: ArticleEditionWhereInput!
  ) {
    articleEditions(
      first: $first
      skip: $skip
      where: $where
      orderBy: publishedAt_DESC
      stage: PUBLISHED
    ) { ${ARTICLE_SUMMARY_FIELDS} }
    articleEditionsConnection(where: $where, stage: PUBLISHED) {
      aggregate { count }
    }
  }
`;

export const GET_PUBLISHED_ARTICLE_QUERY = `
  query PublishedArticle($routeKey: String!) {
    articleEdition(where: { routeKey: $routeKey }, stage: PUBLISHED) {
      ${ARTICLE_SUMMARY_FIELDS}
    }
  }
`;

function providerLocale(locale: ArticleLocale, schema: EditorialSchema) {
  return schema.locales.find((value) => value.toLowerCase() === locale)
    ?? schema.locales.find((value) => value.toLowerCase().startsWith(`${locale}_`));
}

function imageLocaleArgs(locale: ArticleLocale, schema: EditorialSchema) {
  const locales = [...new Set([providerLocale(locale, schema), ...schema.locales].filter(Boolean))].join(", ");
  return locales ? `(forceParentLocale: false, locales: [${locales}])` : "";
}

function summaryFields(schema: EditorialSchema, locale: ArticleLocale) {
  const has = (field: string) => schema.fields.has(field);
  const artworkLocales = imageLocaleArgs(locale, schema);
  return [
    "editionId slug title excerpt publishedAt updatedAt",
    has("coverAsset") && `coverAsset${artworkLocales} { url }`,
    has("socialAsset") && `socialAsset${artworkLocales} { url }`,
    has("bodyBlocks") && `coverFigures: bodyBlocks(first: 16) { ... on FigureBlock { asset${artworkLocales} { url } alt } }`,
    has("coverAlt") && "coverAlt",
    has("noIndex") && "noIndex",
    has("readingMinutes") ? "readingMinutes" : has("readIngMinutes") && "readingMinutes: readIngMinutes",
    has("disciplines") ? "disciplines { disciplineId slug name }" : has("discipline") && "discipline { disciplineId slug name }",
    has("series") ? "series { seriesId slug name }" : has("serie") && "series: serie { seriesId slug name }",
  ].filter(Boolean).join("\n");
}

function mapSummary(raw: z.infer<typeof articleSummarySchema>): ArticleSummary {
  const assigned = raw.coverAsset ?? raw.socialAsset;
  const firstFigure = raw.coverFigures.flatMap(({ asset, alt }) => {
    const image = Array.isArray(asset) ? asset[0] : asset;
    return image ? [{ url: image.url, alt: alt ?? "" }] : [];
  })[0];
  return {
    editionId: raw.editionId,
    slug: raw.slug,
    title: raw.title,
    excerpt: raw.excerpt ?? null,
    cover: assigned ? { url: assigned.url, alt: raw.coverAlt ?? raw.title } : firstFigure ?? null,
    readingMinutes: raw.readingMinutes ?? null,
    publishedAt: raw.publishedAt ?? null,
    updatedAt: raw.updatedAt,
    ...(raw.noIndex ? { noIndex: true } : {}),
    disciplines: (raw.discipline ? [raw.discipline] : raw.disciplines).map((item) => ({
      id: item.disciplineId ?? item.slug,
      slug: item.slug,
      name: item.name,
    })),
    series: raw.series
      ? {
          id: raw.series.seriesId ?? raw.series.slug,
          slug: raw.series.slug,
          name: raw.series.name,
        }
      : null,
  };
}

export async function listPublishedArticles(
  input: ArticleListQuery,
  execute: GraphqlExecutor,
  schema?: EditorialSchema,
  editionId?: string,
): Promise<ArticleListResult> {
  const language = schema ? schema.languages.find((value) => value.toLowerCase() === input.locale) : input.locale.toUpperCase();
  if (!language) return { items: [], pagination: { page: input.page, limit: input.limit, total: 0, totalPages: 0 } };
  const where: Record<string, unknown> = { language };
  if (editionId) where.editionId = editionId;
  if (input.discipline) {
    where[schema && !schema.fields.has("disciplines") ? "discipline" : "disciplines_some"] = { slug: input.discipline };
  }
  if (input.series) {
    where[schema && !schema.fields.has("series") ? "serie" : "series"] = { slug: input.series };
  }
  if (input.q) where._search = input.q;
  if (input.time) where[input.time === "short" ? "readingMinutes_lte" : "readingMinutes_gt"] = 10;
  if (input.time && schema && !schema.fields.has("readingMinutes")) {
    delete where.readingMinutes_lte;
    delete where.readingMinutes_gt;
    where[input.time === "short" ? "readIngMinutes_lte" : "readIngMinutes_gt"] = 10;
  }
  if (input.type) where.articleType = input.type;
  const locale = schema && providerLocale(input.locale, schema);
  const minutes = schema && !schema.fields.has("readingMinutes") ? "readIngMinutes" : "readingMinutes";
  const query = schema ? LIST_PUBLISHED_ARTICLES_QUERY
    .replace(ARTICLE_SUMMARY_FIELDS, summaryFields(schema, input.locale))
    .replace("orderBy: publishedAt_DESC", `orderBy: ${input.sort === "short" ? `${minutes}_ASC` : "publishedAt_DESC"}`)
    .replace("stage: PUBLISHED\n    )", `stage: PUBLISHED${locale ? `\n      locales: [${locale}]` : ""}\n    )`)
    : LIST_PUBLISHED_ARTICLES_QUERY;
  const raw = await execute(query, {
    first: input.limit,
    skip: (input.page - 1) * input.limit,
    where,
  });
  const response = articleListResponseSchema.parse(raw);
  const total = response.articleEditionsConnection.aggregate.count;

  return {
    items: response.articleEditions.map(mapSummary),
    pagination: {
      page: input.page,
      limit: input.limit,
      total,
      totalPages: Math.ceil(total / input.limit),
    },
  };
}

export async function getPublishedArticle(
  locale: ArticleLocale,
  slug: string,
  execute: GraphqlExecutor,
  schema?: EditorialSchema,
): Promise<ArticleSummary | null> {
  const localeArgument = schema && providerLocale(locale, schema);
  const query = schema ? GET_PUBLISHED_ARTICLE_QUERY.replace(ARTICLE_SUMMARY_FIELDS, summaryFields(schema, locale))
    .replace("stage: PUBLISHED)", `stage: PUBLISHED${localeArgument ? `, locales: [${localeArgument}]` : ""})`) : GET_PUBLISHED_ARTICLE_QUERY;
  const raw = await execute(query, {
    routeKey: `${locale}/${slug}`,
  });
  const response = articleDetailResponseSchema.parse(raw);
  return response.articleEdition ? mapSummary(response.articleEdition) : null;
}

const nullableText = z.string().nullish();
const asset = z.object({ url: assetUrl }).nullish();
const richText = z.object({ raw: z.unknown() }).nullish();
const blockSchema = z.object({
  __typename: z.string(), id: z.string(), anchorId: nullableText, heading: nullableText,
  headingLevel: z.number().nullish(), content: richText,
  asset: z.union([z.array(asset).transform((items) => items[0]), asset]), alt: nullableText,
  caption: nullableText, title: nullableText, code: nullableText, quote: nullableText,
  attribution: nullableText, language: nullableText, data: z.unknown().optional(), accessibleSummary: nullableText,
});
const detailSchema = articleSummarySchema.extend({
  language: z.string(), dek: nullableText, summary: richText,
  seoTitle: nullableText, seoDescription: nullableText, noIndex: z.boolean().nullish(),
  author: z.object({ name: z.string() }).nullish(),
  bodyBlocks: z.array(blockSchema).default([]),
  resources: z.array(z.object({ id: z.string(), label: z.string(), asset: asset.transform((value) => value ?? null) })).default([]),
  group: z.object({ editions: z.array(z.object({ slug: articleSummarySchema.shape.slug, language: z.string() })) }).nullish(),
  chapter: z.object({ seriesPart: z.object({
    seriesVolume: z.object({ serie: taxonomySchema.nullish() }).nullish(),
  }).nullish() }).nullish(),
});

export async function getEditorialArticleDetail(locale: ArticleLocale, slug: string, execute: GraphqlExecutor, schema: EditorialSchema, stage: "PUBLISHED" | "DRAFT" = "PUBLISHED"): Promise<ArticleDetail | null> {
  const localeArgument = providerLocale(locale, schema);
  const figureAsset = `asset${imageLocaleArgs(locale, schema)}`;
  const otherLanguage = schema.languages.find((value) => value.toLowerCase() === (locale === "es" ? "en" : "es"));
  const has = (field: string) => schema.fields.has(field);
  const result = await execute(`query EditorialArticleDetail($routeKey: String!) {
    articleEdition(where: { routeKey: $routeKey }, stage: ${stage}${localeArgument ? `, locales: [${localeArgument}]` : ""}) {
      ${summaryFields(schema, locale)}
      language dek summary { raw } seoTitle seoDescription author { name }
      bodyBlocks(first: 100) {
        __typename
        ... on TextSection { id ${schema.textSectionReady ? "anchorId heading headingLevel content { raw }" : ""} }
        ... on FigureBlock { id ${figureAsset} { url } alt caption }
        ... on CalloutBlock { id title content { raw } }
        ... on CodeBlock { id code caption: ${schema.codeCaption} ${schema.codeLanguage ? "language" : ""} }
        ... on QuoteBlock { id quote attribution }
        ... on TableBlock { id caption accessibleSummary data }
      }
      ${has("resources") ? "resources { id label asset { url } }" : ""}
      ${has("seriesChapter") ? "chapter: seriesChapter { seriesPart { seriesVolume { serie { seriesId slug name } } } }" : ""}
      ${stage === "PUBLISHED" && has("group") && schema.groupEditions && otherLanguage ? `group { editions(first: 1, where: { language: ${otherLanguage} }) { slug language } }` : ""}
    }
  }`, { routeKey: `${locale}/${slug}` });
  const { articleEdition: raw } = z.object({ articleEdition: detailSchema.nullable() }).parse(result);
  if (!raw || raw.language.toLowerCase() !== locale || raw.slug !== slug) return null;
  const translation = raw.group?.editions.find((edition) => edition.language === otherLanguage);
  const series = raw.series ?? raw.chapter?.seriesPart?.seriesVolume?.serie;
  return {
    ...mapSummary({ ...raw, series }), dek: raw.dek, summary: raw.summary, author: raw.author,
    bodyBlocks: raw.bodyBlocks, resources: raw.resources, translationSlug: translation?.slug ?? null,
    seoTitle: raw.seoTitle, seoDescription: raw.seoDescription,
  };
}
