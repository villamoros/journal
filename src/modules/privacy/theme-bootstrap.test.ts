import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";
import { initialThemeScript } from "./theme-bootstrap";
import { THEME_STORAGE_KEY } from "./contracts";

it("reads a permitted stored theme before paint and otherwise uses the system without reading storage", () => {
  const document = { documentElement: { dataset: {}, style: {} } };
  const getItem = vi.fn().mockReturnValue("light");
  const context = { document, matchMedia: () => ({ matches: true }), localStorage: { getItem } };
  runInNewContext(initialThemeScript(false), context);
  expect(getItem).not.toHaveBeenCalled();
  expect(document.documentElement).toEqual({ dataset: { theme: "ink" }, style: { colorScheme: "dark" } });

  runInNewContext(initialThemeScript(true), context);
  expect(getItem).toHaveBeenCalledWith(THEME_STORAGE_KEY);
  expect(document.documentElement).toEqual({ dataset: { theme: "paper" }, style: { colorScheme: "light" } });
});
