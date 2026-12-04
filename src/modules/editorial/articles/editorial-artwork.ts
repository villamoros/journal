import type { ArticleSummary } from "./article-contract";

const folder = "/images/editorial";
const artwork = {
  architecture: `${folder}/coastal-cliffs.webp`,
  engineering: `${folder}/modular-blocks.webp`,
  intelligence: `${folder}/windswept-pine.webp`,
  products: `${folder}/harbor.webp`,
  management: `${folder}/lighthouse.webp`,
  systems: `${folder}/mountains.webp`,
  strategy: `${folder}/ruins.webp`,
};

const themes: Record<string, keyof typeof artwork> = {
  "software-architecture": "architecture", "arquitectura-de-software": "architecture",
  "software-engineering": "engineering", "ingenieria-de-software": "engineering",
  "artificial-intelligence": "intelligence", "inteligencia-artificial": "intelligence",
  "product-design": "products", "diseno-de-productos": "products",
  "systems-engineering": "systems", "ingenieria-de-sistemas": "systems", "dev-sec-ops": "systems",
  "technology-strategy": "strategy", "estrategia-tecnologica": "strategy", "product-management": "management",
};

const illustrations = Object.values(artwork);

function stableArtwork(seed: string) {
  let hash = 0;
  for (const character of seed) hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
  return illustrations[hash % illustrations.length];
}

export function catalogArtwork(slug: string, name = "") {
  const key = themes[slug];
  if (key) return artwork[key];
  const label = ` ${slug.replaceAll("-", " ")} ${name.toLowerCase()} `;
  const matching = Object.entries(themes).find(([topic]) => label.includes(topic.replaceAll("-", " ")));
  return matching ? artwork[matching[1]] : stableArtwork(slug);
}

export function articleArtwork(article: Pick<ArticleSummary, "slug" | "cover" | "disciplines">) {
  if (article.cover) return article.cover;
  const topic = article.disciplines[0];
  return { url: topic ? catalogArtwork(topic.slug, topic.name) : stableArtwork(article.slug), alt: "" };
}
