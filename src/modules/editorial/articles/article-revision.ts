import { setTimeout } from "node:timers/promises";

export function isEditorialRevisionCurrent(timestamp: string, expected: string) {
  const current = Date.parse(timestamp);
  const desired = Date.parse(expected);
  if (current !== desired) return current > desired;
  const fraction = (value: string) => (value.match(/\.(\d+)/)?.[1] ?? "").padEnd(9, "0");
  return fraction(timestamp) >= fraction(expected);
}

export async function waitForEditorialRevision<T extends { updatedAt: string }>(
  read: () => Promise<T | null>, expected: string,
) {
  let article = await read();
  for (const delay of [200, 400, 800]) {
    if (article && isEditorialRevisionCurrent(article.updatedAt, expected)) return article;
    await setTimeout(delay);
    article = await read();
  }
  return article && isEditorialRevisionCurrent(article.updatedAt, expected) ? article : null;
}
