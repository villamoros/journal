import { describe, expect, it } from "vitest";

import { DEFAULT_READER_STATE, parseReaderState, readerArticleHref, readerStorageKey, updateReaderArticle } from "./state";

const spanish = { id: "edition-es", locale: "es", slug: "decisiones", title: "Decisiones" } as const;
const english = { id: "edition-en", locale: "en", slug: "decisions", title: "Decisions" } as const;

describe("reader state", () => {
  it("keeps accounts separate and preserves their data after serialization", () => {
    const storage = new Map<string, string>();
    const keyA = readerStorageKey("reader-a");
    storage.set(keyA, JSON.stringify(updateReaderArticle(DEFAULT_READER_STATE, spanish, { saved: true }, 1)));
    expect(parseReaderState(storage.get(keyA) ?? null).entries).toMatchObject([{ id: spanish.id, savedAt: 1 }]);
    expect(parseReaderState(storage.get(readerStorageKey("reader-b")) ?? null).entries).toEqual([]);
  });

  it("keeps progress when a saved article is removed and ignores older checkpoints", () => {
    const saved = updateReaderArticle(DEFAULT_READER_STATE, spanish, { saved: true, progress: 42 }, 1);
    const removed = updateReaderArticle(saved, spanish, { saved: false }, 2);
    expect(removed.entries).toEqual([{ ...spanish, savedAt: undefined, progress: 42, updatedAt: 1 }]);
    expect(updateReaderArticle(removed, spanish, { progress: 20 }, 3)).toBe(removed);
    const completed = updateReaderArticle(removed, spanish, { progress: 100 }, 4);
    expect(updateReaderArticle(completed, spanish, { progress: 99 }, 5)).toBe(completed);
  });

  it("stores editions independently and resumes in the language of each edition", () => {
    const read = updateReaderArticle(DEFAULT_READER_STATE, spanish, { progress: 10 }, 1);
    const saved = updateReaderArticle(read, english, { saved: true }, 2);
    expect(saved.entries).toHaveLength(2);
    expect(readerArticleHref(spanish, true)).toBe("/es/articulos/decisiones?resume=1");
    expect(readerArticleHref(english)).toBe("/en/articulos/decisions");
  });

  it("rejects malformed stored data and editorial slugs", () => {
    expect(() => parseReaderState('{"entries":[12]}')).toThrow();
    expect(() => updateReaderArticle(DEFAULT_READER_STATE, { ...spanish, slug: "../preferences" }, { saved: true }, 1)).toThrow();
  });
});
