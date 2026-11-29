type SectionBlock = {
  id: string;
  __typename: string;
  heading?: string | null;
  headingLevel?: number | null;
};

export function sectionRange<T extends SectionBlock>(blocks: readonly T[], id: string): readonly T[] {
  const start = blocks.findIndex((block) => block.id === id);
  if (start === -1) return [];
  const section = blocks[start];
  if (section.__typename !== "TextSection" || !section.heading?.trim()) return [];
  const level = section.headingLevel ?? 2;
  const end = blocks.findIndex((block, index) => index > start && block.__typename === "TextSection" &&
    Boolean(block.heading?.trim()) && (block.headingLevel ?? 2) <= level);
  return blocks.slice(start, end === -1 ? blocks.length : end);
}
